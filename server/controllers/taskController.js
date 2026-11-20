import Task from '../models/Task.js';
import Project from '../models/Project.js';
import * as h from '../utils/helpers.js';
import * as v from '../utils/validators.js';
import Sprint from '../models/Sprint.js';
import User from '../models/User.js';
import { getRole, isTeamMember, loadProject, HttpError } from '../utils/access.js';

const PEOPLE = 'name email';

const loadTask = async (id, user, opts) => {
  const task = v.isValidObjectId(String(id)) ? await Task.findById(id) : null;
  if (!task) throw new HttpError(404, 'Task not found');
  try {
    const project = await loadProject(task.project, user, opts);
    return { task, project };
  } catch (err) {
    throw err.status === 404 ? new HttpError(404, 'Task not found') : err;
  }
};

const populate = (query) =>
  query.populate('assignee', PEOPLE).populate('reporter', PEOPLE);

// Epics sit at the top; stories/tasks/bugs may belong to an epic; sub-tasks belong to a story/task/bug.
const checkParent = async (type, parentId, project) => {
  if (parentId === null || parentId === undefined || parentId === '') {
    if (type === 'subtask') throw new HttpError(400, 'Sub-tasks need a parent issue');
    return null;
  }
  if (type === 'epic') throw new HttpError(400, 'Epics cannot have a parent');
  const parent = v.isValidObjectId(String(parentId)) ? await Task.findById(parentId) : null;
  if (!parent || !parent.project.equals(project._id)) {
    throw new HttpError(400, 'Parent issue not found in this project');
  }
  if (type === 'subtask' && ['epic', 'subtask'].includes(parent.type)) {
    throw new HttpError(400, 'Sub-tasks must belong to a story, task or bug');
  }
  if (type !== 'subtask' && parent.type !== 'epic') {
    throw new HttpError(400, `A ${type} can only belong to an epic`);
  }
  return parent;
};

// A sprint must belong to the project and still be open; epics span sprints so they never join one.
const checkSprint = async (sprintId, type, project) => {
  if (sprintId === null || sprintId === undefined || sprintId === '') return null;
  if (type === 'epic') throw new HttpError(400, 'Epics cannot be added to a sprint');
  const sprint = v.isValidObjectId(String(sprintId)) ? await Sprint.findById(sprintId) : null;
  if (!sprint || !sprint.project.equals(project._id)) throw new HttpError(400, 'Sprint not found in this project');
  if (sprint.status === 'completed') throw new HttpError(400, 'Cannot add issues to a completed sprint');
  return sprint._id;
};

const checkAssignee = (assignee, project) => {
  if (assignee === null || assignee === undefined || assignee === '') return null;
  if (!v.isValidObjectId(String(assignee)) || !isTeamMember(project, assignee)) {
    throw new HttpError(400, 'Assignee must be a member of the project team');
  }
  return assignee;
};

const validateFields = (body, { partial }) => {
  const checks = [
    ['title', v.isValidTaskTitle, 'Task title must be 1-120 characters'],
    ['status', v.isValidStatus, 'Invalid status'],
    ['priority', v.isValidPriority, 'Invalid priority'],
  ];
  for (const [field, ok, message] of checks) {
    if ((!partial && field === 'title') || body[field] !== undefined) {
      if (!ok(body[field])) throw new HttpError(400, message);
    }
  }
  if (body.dueDate !== undefined && body.dueDate !== null && !v.isValidDateString(body.dueDate)) {
    throw new HttpError(400, 'Due date must be formatted as YYYY-MM-DD');
  }
  if (body.storyPoints !== undefined && body.storyPoints !== null &&
      !(Number.isInteger(body.storyPoints) && body.storyPoints >= 0 && body.storyPoints <= 100)) {
    throw new HttpError(400, 'Story points must be a whole number from 0 to 100');
  }
  // Labels are free-form and editable by any team member who can edit issues (viewers are blocked earlier).
  if (
    body.tags !== undefined &&
    !(
      Array.isArray(body.tags) &&
      body.tags.length <= 10 &&
      new Set(body.tags).size === body.tags.length &&
      body.tags.every(v.isValidTag)
    )
  ) {
    throw new HttpError(400, 'Labels must be unique, at most 10, each 2-24 lowercase letters, digits or dashes');
  }
};

// Dependency links: only issues of this project, no self links, and never a cycle (A blocks B blocks A).
const checkBlockers = async (task, ids, project) => {
  if (!Array.isArray(ids) || ids.length > 20 || !ids.every((id) => v.isValidObjectId(String(id)))) {
    throw new HttpError(400, 'blockedBy must be a list of at most 20 issue ids');
  }
  const unique = [...new Set(ids.map(String))];
  if (unique.includes(String(task._id))) throw new HttpError(400, 'An issue cannot block itself');
  const all = await Task.find({ project: project._id }).select('blockedBy');
  const links = new Map(all.map((t) => [String(t._id), t.blockedBy.map(String)]));
  if (unique.some((id) => !links.has(id))) throw new HttpError(400, 'Blocking issue not found in this project');
  // Following "blocked by" from any new blocker must never lead back to this issue.
  const seen = new Set();
  const stack = [...unique];
  while (stack.length) {
    const id = stack.pop();
    if (id === String(task._id)) throw new HttpError(400, 'That link would create a circular dependency');
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(links.get(id) || []));
  }
  return unique;
};

const TRACKED = [
  ['status', 'status'],
  ['priority', 'priority'],
  ['storyPoints', 'points'],
  ['dueDate', 'due'],
  ['assignee', 'assignee'],
  ['reporter', 'reporter'],
  ['sprint', 'sprint'],
];

// Turns a change set into audit-trail entries with human-readable values.
const describeChanges = async (task, changes, by) => {
  const userIds = [changes.assignee, task.assignee, changes.reporter, task.reporter].filter(Boolean);
  const users = new Map((await User.find({ _id: { $in: userIds } }).select('name')).map((u) => [String(u._id), u.name]));
  const sprintIds = [changes.sprint, task.sprint].filter(Boolean);
  const sprints = new Map((await Sprint.find({ _id: { $in: sprintIds } }).select('name')).map((s) => [String(s._id), s.name]));
  const show = (field, value) => {
    if (value === undefined || value === null || value === '') return '';
    if (field === 'assignee' || field === 'reporter') return users.get(String(value)) || '';
    if (field === 'sprint') return sprints.get(String(value)) || '';
    if (field === 'dueDate') return new Date(value).toISOString().slice(0, 10);
    return String(value);
  };
  const entries = [];
  for (const [field, label] of TRACKED) {
    if (!(field in changes)) continue;
    const from = show(field, task[field]);
    const to = show(field, changes[field]);
    if (from !== to) entries.push({ at: new Date(), by, field: label, from, to });
  }
  if ('blockedBy' in changes && String(changes.blockedBy) !== String(task.blockedBy)) {
    entries.push({ at: new Date(), by, field: 'blocked by', from: String(task.blockedBy.length), to: String(changes.blockedBy.length) });
  }
  return entries;
};

export const getTasks = async (req, res, next) => {
  try {
    const { project, status, type, assignee, parent } = req.query;
    if (!v.isValidObjectId(project)) throw new HttpError(400, 'A valid project id is required');
    if (status !== undefined && !v.isValidStatus(status)) throw new HttpError(400, 'Invalid status filter');
    if (type !== undefined && !v.isValidIssueType(type)) throw new HttpError(400, 'Invalid type filter');
    await loadProject(project, req.user);

    const filter = { project };
    if (req.query.q) filter.title = new RegExp(h.escapeRegex(req.query.q), 'i');
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (parent && v.isValidObjectId(parent)) filter.parent = parent;
    if (req.query.sprint === 'backlog') filter.sprint = null;
    else if (v.isValidObjectId(req.query.sprint)) filter.sprint = req.query.sprint;
    if (assignee === 'me') filter.assignee = req.user._id;
    else if (assignee === 'unassigned') filter.assignee = null;
    else if (v.isValidObjectId(assignee)) filter.assignee = assignee;

    const sortField = v.isValidSortField(req.query.sort) ? req.query.sort : 'createdAt';
    const query = populate(Task.find(filter).select('-comments -history -decisions')).sort(
      h.buildSort(sortField, req.query.order)
    );
    if (req.query.page) {
      const { page, limit, skip } = h.parsePagination(req.query);
      const total = await Task.countDocuments(filter);
      res.set('X-Paging', JSON.stringify(h.getPagingMeta(total, page, limit)));
      query.skip(skip).limit(limit);
    }
    res.json(await query);
  } catch (error) {
    next(error);
  }
};

export const getTask = async (req, res, next) => {
  try {
    const { task } = await loadTask(req.params.id, req.user);
    await task.populate([
      { path: 'assignee', select: PEOPLE },
      { path: 'reporter', select: PEOPLE },
      { path: 'comments.author', select: PEOPLE },
      { path: 'decisions.author', select: PEOPLE },
      { path: 'blockedBy', select: 'key title status type' },
    ]);
    res.json(task);
  } catch (error) {
    next(error);
  }
};

export const createTask = async (req, res, next) => {
  try {
    const project = await loadProject(req.body.project, req.user, { write: true });
    const type = req.body.type ?? 'task';
    if (!v.isValidIssueType(type)) throw new HttpError(400, 'Invalid issue type');
    validateFields(req.body, { partial: false });
    const parent = await checkParent(type, req.body.parent, project);
    const assignee = checkAssignee(req.body.assignee, project);
    // Sub-tasks follow their parent into its sprint unless told otherwise.
    const sprint = await checkSprint(
      req.body.sprint !== undefined ? req.body.sprint : type === 'subtask' ? parent?.sprint : null,
      type,
      project
    );

    // Atomically reserve the next issue number for the project.
    if (!project.key) {
      await Project.updateOne({ _id: project._id, key: { $exists: false } }, { $set: { key: h.makeProjectKey(project.name) } });
    }
    const { key, issueCounter } = await Project.findByIdAndUpdate(
      project._id,
      { $inc: { issueCounter: 1 } },
      { new: true }
    );

    const data = h.pick(req.body, ['title', 'description', 'status', 'priority', 'dueDate', 'tags', 'storyPoints']);
    const task = await Task.create({
      ...data,
      project: project._id,
      type,
      parent: parent?._id,
      sprint: sprint ?? undefined,
      // Timestamps feed the burndown report.
      sprintAddedAt: sprint ? new Date() : undefined,
      completedAt: data.status === 'done' ? new Date() : undefined,
      assignee: assignee ?? undefined,
      reporter: req.user._id,
      history: [{ field: 'created', by: req.user._id, to: data.status || 'todo' }],
      number: issueCounter,
      key: `${key}-${issueCounter}`,
    });
    res.status(201).json(await populate(Task.findById(task._id).select('-comments -history -decisions')));
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const { task, project } = await loadTask(req.params.id, req.user, { write: true });
    const changes = h.pick(req.body, [
      'title', 'description', 'status', 'priority', 'dueDate', 'assignee', 'reporter', 'parent', 'tags',
      'sprint', 'storyPoints', 'blockedBy',
    ]);
    validateFields(changes, { partial: true });
    // The reporter can be corrected at any time, but an issue always has one and it must be a teammate.
    if ('reporter' in changes) {
      if (!v.isValidObjectId(String(changes.reporter)) || !isTeamMember(project, changes.reporter)) {
        throw new HttpError(400, 'Reporter must be a member of the project team');
      }
    }
    if ('assignee' in changes) changes.assignee = checkAssignee(changes.assignee, project) ?? undefined;
    if ('parent' in changes) {
      if (String(changes.parent) === String(task._id)) throw new HttpError(400, 'An issue cannot be its own parent');
      changes.parent = (await checkParent(task.type, changes.parent, project))?._id;
    }
    if ('sprint' in changes) changes.sprint = (await checkSprint(changes.sprint, task.type, project)) ?? undefined;
    if ('blockedBy' in changes) changes.blockedBy = await checkBlockers(task, changes.blockedBy, project);
    if (changes.storyPoints === null) changes.storyPoints = undefined;
    if (changes.dueDate === null) changes.dueDate = undefined;
    // Record when the issue was finished and when it joined its sprint (burndown history).
    if ('status' in changes && changes.status !== task.status) {
      changes.completedAt = changes.status === 'done' ? new Date() : undefined;
    }
    const sprintChanged = 'sprint' in changes && String(changes.sprint ?? '') !== String(task.sprint ?? '');
    if (sprintChanged) changes.sprintAddedAt = changes.sprint ? new Date() : undefined;
    const entries = await describeChanges(task, changes, req.user._id);
    Object.assign(task, changes);
    if (entries.length) task.history = [...task.history, ...entries].slice(-200);
    await task.save();
    // Sub-tasks travel with their parent between the backlog and sprints.
    if (sprintChanged && task.type !== 'subtask') {
      await Task.updateMany(
        { parent: task._id, type: 'subtask' },
        changes.sprint
          ? { $set: { sprint: changes.sprint, sprintAddedAt: new Date() } }
          : { $unset: { sprint: 1, sprintAddedAt: 1 } }
      );
    }
    res.json(await populate(Task.findById(task._id).select('-comments -history -decisions')));
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    const { task } = await loadTask(req.params.id, req.user, { write: true });
    if (task.type === 'epic') {
      // Children survive an epic being deleted; they just lose the link.
      await Task.updateMany({ parent: task._id }, { $unset: { parent: 1 } });
    } else {
      await Task.deleteMany({ parent: task._id });
    }
    await task.deleteOne();
    res.json({ message: 'Task removed' });
  } catch (error) {
    next(error);
  }
};

/* ---------- Comments ---------- */

export const addComment = async (req, res, next) => {
  try {
    const { task } = await loadTask(req.params.id, req.user, { write: true });
    const body = h.sanitizeText(req.body.body);
    if (!body || body.length > 5000) throw new HttpError(400, 'Comment must be 1-5000 characters');
    task.comments.push({ author: req.user._id, body });
    await task.save();
    await task.populate('comments.author', PEOPLE);
    res.status(201).json(task.comments);
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (req, res, next) => {
  try {
    const { task, project } = await loadTask(req.params.id, req.user, { write: true });
    const comment = task.comments.id(req.params.commentId);
    if (!comment) throw new HttpError(404, 'Comment not found');
    if (!comment.author.equals(req.user._id) && getRole(project, req.user._id) !== 'admin') {
      throw new HttpError(403, 'You can only delete your own comments');
    }
    comment.deleteOne();
    await task.save();
    await task.populate('comments.author', PEOPLE);
    res.json(task.comments);
  } catch (error) {
    next(error);
  }
};

/* ---------- Decisions ---------- */

export const addDecision = async (req, res, next) => {
  try {
    const { task } = await loadTask(req.params.id, req.user, { write: true });
    const text = h.sanitizeText(req.body.text);
    const why = h.sanitizeText(req.body.why || '');
    if (!text || text.length > 300) throw new HttpError(400, 'A decision needs 1-300 characters');
    if (why.length > 2000) throw new HttpError(400, 'The reasoning is limited to 2000 characters');
    task.decisions.push({ author: req.user._id, text, why });
    await task.save();
    await task.populate('decisions.author', PEOPLE);
    res.status(201).json(task.decisions);
  } catch (error) {
    next(error);
  }
};

export const deleteDecision = async (req, res, next) => {
  try {
    const { task, project } = await loadTask(req.params.id, req.user, { write: true });
    const decision = task.decisions.id(req.params.decisionId);
    if (!decision) throw new HttpError(404, 'Decision not found');
    if (!decision.author.equals(req.user._id) && getRole(project, req.user._id) !== 'admin') {
      throw new HttpError(403, 'You can only delete your own decisions');
    }
    decision.deleteOne();
    await task.save();
    await task.populate('decisions.author', PEOPLE);
    res.json(task.decisions);
  } catch (error) {
    next(error);
  }
};

// Every decision logged in a project, newest first, for the project-wide decision log.
export const getDecisions = async (req, res, next) => {
  try {
    if (!v.isValidObjectId(req.query.project)) throw new HttpError(400, 'A valid project id is required');
    await loadProject(req.query.project, req.user);
    const tasks = await Task.find({ project: req.query.project, 'decisions.0': { $exists: true } })
      .select('key title decisions')
      .populate('decisions.author', PEOPLE);
    const rows = tasks.flatMap((t) =>
      t.decisions.map((d) => ({
        _id: d._id,
        issue: { _id: t._id, key: t.key, title: t.title },
        text: d.text,
        why: d.why,
        author: d.author,
        createdAt: d.createdAt,
      }))
    );
    rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

// One merged feed per issue: audit trail, comments and decisions. Issues created before history existed
// still get a "created" and "done" line from their timestamps.
export const getActivity = async (req, res, next) => {
  try {
    const { task } = await loadTask(req.params.id, req.user);
    await task.populate([
      { path: 'history.by', select: PEOPLE },
      { path: 'comments.author', select: PEOPLE },
      { path: 'decisions.author', select: PEOPLE },
      { path: 'reporter', select: PEOPLE },
    ]);
    const feed = [];
    if (!task.history.some((e) => e.field === 'created')) {
      feed.push({ kind: 'change', at: task.createdAt, by: task.reporter, field: 'created', to: '' });
    }
    if (task.completedAt && !task.history.some((e) => e.field === 'status' && e.to === 'done')) {
      feed.push({ kind: 'change', at: task.completedAt, by: null, field: 'status', from: '', to: 'done' });
    }
    task.history.forEach((e) => feed.push({ kind: 'change', at: e.at, by: e.by, field: e.field, from: e.from, to: e.to }));
    task.comments.forEach((c) => feed.push({ kind: 'comment', at: c.createdAt, by: c.author, text: c.body }));
    task.decisions.forEach((d) => feed.push({ kind: 'decision', at: d.createdAt, by: d.author, text: d.text, why: d.why }));
    feed.sort((a, b) => new Date(b.at) - new Date(a.at));
    res.json(feed);
  } catch (error) {
    next(error);
  }
};
