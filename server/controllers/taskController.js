import Task from '../models/Task.js';
import Project from '../models/Project.js';
import * as h from '../utils/helpers.js';
import * as v from '../utils/validators.js';

const findAccessibleProject = async (projectId, userId) => {
  const project = await Project.findById(projectId);
  if (!project) return null;
  const hasAccess =
    project.owner.equals(userId) || project.members.some((m) => m.equals(userId));
  return hasAccess ? project : null;
};

export const getTasks = async (req, res, next) => {
  try {
    const { project, status } = req.query;
    if (!v.isValidObjectId(project)) {
      res.status(400);
      throw new Error('A valid project id is required');
    }
    if (status !== undefined && !v.isValidStatus(status)) {
      res.status(400);
      throw new Error('Invalid status filter');
    }
    if (!(await findAccessibleProject(project, req.user._id))) {
      res.status(404);
      throw new Error('Project not found');
    }
    const filter = { project };
    if (req.query.q) {
      filter.title = new RegExp(h.escapeRegex(req.query.q), 'i');
    }
    if (status) filter.status = status;
    const query = Task.find(filter).sort(h.buildSort(req.query.sort, req.query.order));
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

export const createTask = async (req, res, next) => {
  try {
    if (!(await findAccessibleProject(req.body.project, req.user._id))) {
      res.status(404);
      throw new Error('Project not found');
    }
    if (req.body.dueDate !== undefined && !v.isValidDateString(req.body.dueDate)) {
      res.status(400);
      throw new Error('Due date must be formatted as YYYY-MM-DD');
    }
    if (!v.isValidTaskTitle(req.body.title)) {
      res.status(400);
      throw new Error('Task title must be 1-120 characters');
    }
    if (req.body.priority !== undefined && !v.isValidPriority(req.body.priority)) {
      res.status(400);
      throw new Error('Invalid priority');
    }
    res.status(201).json(await Task.create(req.body));
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task || !(await findAccessibleProject(task.project, req.user._id))) {
      res.status(404);
      throw new Error('Task not found');
    }
    Object.assign(
      task,
      h.pick(req.body, ['title', 'description', 'status', 'priority', 'dueDate', 'assignee', 'tags'])
    );
    res.json(await task.save());
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task || !(await findAccessibleProject(task.project, req.user._id))) {
      res.status(404);
      throw new Error('Task not found');
    }
    await task.deleteOne();
    res.json({ message: 'Task removed' });
  } catch (error) {
    next(error);
  }
};
