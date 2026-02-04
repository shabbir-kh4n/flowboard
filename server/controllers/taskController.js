import Task from '../models/Task.js';
import Project from '../models/Project.js';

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
    if (!(await findAccessibleProject(project, req.user._id))) {
      res.status(404);
      throw new Error('Project not found');
    }
    const filter = { project };
    if (status) filter.status = status;
    res.json(await Task.find(filter).sort('-createdAt'));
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
    ['title', 'description', 'status', 'priority', 'dueDate', 'assignee', 'tags'].forEach(
      (key) => {
        if (req.body[key] !== undefined) task[key] = req.body[key];
      }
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
