import Sprint from '../models/Sprint.js';
import Task from '../models/Task.js';
import * as v from '../utils/validators.js';
import { loadProject, HttpError } from '../utils/access.js';
import { buildBurndown, summarizeSprint } from '../utils/reports.js';

const DAY = 86400000;
const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);

const loadSprint = async (id, user, opts) => {
  const sprint = v.isValidObjectId(String(id)) ? await Sprint.findById(id) : null;
  if (!sprint) throw new HttpError(404, 'Sprint not found');
  try {
    return { sprint, project: await loadProject(sprint.project, user, opts) };
  } catch (err) {
    throw err.status === 404 ? new HttpError(404, 'Sprint not found') : err;
  }
};

const checkDates = (start, end) => {
  for (const d of [start, end]) {
    if (d !== undefined && d !== null && !v.isValidDateString(d)) {
      throw new HttpError(400, 'Dates must be formatted as YYYY-MM-DD');
    }
  }
  if (start && end && end < start) throw new HttpError(400, 'End date must be on or after the start date');
};

const checkName = (name) => {
  if (!v.isNonEmptyString(name) || name.trim().length > 60) {
    throw new HttpError(400, 'Sprint name must be 1-60 characters');
  }
};

export const getSprints = async (req, res, next) => {
  try {
    if (!v.isValidObjectId(req.query.project)) throw new HttpError(400, 'A valid project id is required');
    await loadProject(req.query.project, req.user);
    // The report snapshot can be large and has its own endpoints.
    res.json(await Sprint.find({ project: req.query.project }).select('-report').sort('createdAt'));
  } catch (error) {
    next(error);
  }
};

export const createSprint = async (req, res, next) => {
  try {
    const project = await loadProject(req.body.project, req.user, { write: true });
    const count = await Sprint.countDocuments({ project: project._id });
    const name = req.body.name ?? `${project.key || 'Sprint'} Sprint ${count + 1}`;
    checkName(name);
    checkDates(req.body.startDate, req.body.endDate);
    const sprint = await Sprint.create({
      project: project._id,
      name: name.trim(),
      goal: req.body.goal ?? '',
      startDate: req.body.startDate || undefined,
      endDate: req.body.endDate || undefined,
    });
    res.status(201).json(sprint);
  } catch (error) {
    next(error);
  }
};

export const updateSprint = async (req, res, next) => {
  try {
    const { sprint } = await loadSprint(req.params.id, req.user, { write: true });
    if (sprint.status === 'completed') throw new HttpError(400, 'Completed sprints cannot be edited');
    const { name, goal } = req.body;
    if (name !== undefined) checkName(name);
    const start = 'startDate' in req.body ? req.body.startDate : sprint.startDate?.toISOString().slice(0, 10);
    const end = 'endDate' in req.body ? req.body.endDate : sprint.endDate?.toISOString().slice(0, 10);
    checkDates(start, end);
    if (name !== undefined) sprint.name = name.trim();
    if (goal !== undefined) sprint.goal = String(goal).slice(0, 500);
    if ('startDate' in req.body) sprint.startDate = req.body.startDate || undefined;
    if ('endDate' in req.body) sprint.endDate = req.body.endDate || undefined;
    res.json(await sprint.save());
  } catch (error) {
    next(error);
  }
};

export const startSprint = async (req, res, next) => {
  try {
    const { sprint } = await loadSprint(req.params.id, req.user, { write: true });
    if (sprint.status !== 'planned') throw new HttpError(400, 'Only planned sprints can be started');
    if (await Sprint.exists({ project: sprint.project, status: 'active' })) {
      throw new HttpError(400, 'Another sprint is already active. Complete it first.');
    }
    const start = req.body.startDate || sprint.startDate?.toISOString().slice(0, 10) || today();
    const end = req.body.endDate || sprint.endDate?.toISOString().slice(0, 10) || inDays(14);
    checkDates(start, end);
    if (req.body.name !== undefined) {
      checkName(req.body.name);
      sprint.name = req.body.name.trim();
    }
    if (req.body.goal !== undefined) sprint.goal = String(req.body.goal).slice(0, 500);
    // Snapshot the commitment so the burndown and velocity reports have a fixed starting point.
    const members = await Task.find({ sprint: sprint._id, type: { $ne: 'epic' } }).select('storyPoints');
    sprint.startDate = start;
    sprint.endDate = end;
    sprint.startedAt = new Date();
    sprint.committedIssues = members.length;
    sprint.committedPoints = members.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    sprint.status = 'active';
    res.json(await sprint.save());
  } catch (error) {
    next(error);
  }
};

// Finishes the sprint; unfinished issues go back to the backlog or into another planned sprint.
export const completeSprint = async (req, res, next) => {
  try {
    const { sprint } = await loadSprint(req.params.id, req.user, { write: true });
    if (sprint.status !== 'active') throw new HttpError(400, 'Only the active sprint can be completed');
    const moveTo = req.body.moveTo ?? 'backlog';
    let target = null;
    if (moveTo !== 'backlog') {
      target = v.isValidObjectId(String(moveTo)) ? await Sprint.findById(moveTo) : null;
      if (!target || !target.project.equals(sprint.project) || target.status !== 'planned') {
        throw new HttpError(400, 'Open issues can only move to the backlog or a planned sprint');
      }
    }
    const completedAt = new Date();
    // Snapshot the report first: moving open issues out would otherwise erase them from this sprint's history.
    const members = await Task.find({ sprint: sprint._id, type: { $ne: 'epic' } }).select(
      'storyPoints status completedAt sprintAddedAt updatedAt'
    );
    sprint.report = { ...summarizeSprint(members), burndown: buildBurndown(sprint, members, completedAt) };
    const open = { sprint: sprint._id, status: { $ne: 'done' } };
    const moved = await Task.updateMany(
      open,
      target
        ? { $set: { sprint: target._id, sprintAddedAt: completedAt } }
        : { $unset: { sprint: 1, sprintAddedAt: 1 } }
    );
    sprint.status = 'completed';
    sprint.completedAt = completedAt;
    await sprint.save();
    const { report, ...rest } = sprint.toObject();
    res.json({ sprint: rest, moved: moved.modifiedCount });
  } catch (error) {
    next(error);
  }
};

export const deleteSprint = async (req, res, next) => {
  try {
    const { sprint } = await loadSprint(req.params.id, req.user, { write: true });
    if (sprint.status === 'completed') throw new HttpError(400, 'Completed sprints are kept as history');
    await Task.updateMany({ sprint: sprint._id }, { $unset: { sprint: 1, sprintAddedAt: 1 } });
    await sprint.deleteOne();
    res.json({ message: 'Sprint removed' });
  } catch (error) {
    next(error);
  }
};
