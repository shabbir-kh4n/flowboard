import Project from '../models/Project.js';
import Task from '../models/Task.js';

const canAccess = (project, userId) =>
  project.owner.equals(userId) || project.members.some((m) => m.equals(userId));

export const getProjects = async (req, res, next) => {
  try {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }],
    }).sort('-createdAt');
    res.json(projects);
  } catch (error) {
    next(error);
  }
};

export const getProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project || !canAccess(project, req.user._id)) {
      res.status(404);
      throw new Error('Project not found');
    }
    res.json(project);
  } catch (error) {
    next(error);
  }
};

export const createProject = async (req, res, next) => {
  try {
    const { name, description, color } = req.body;
    const project = await Project.create({
      name,
      description,
      color,
      owner: req.user._id,
    });
    res.status(201).json(project);
  } catch (error) {
    next(error);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project || !project.owner.equals(req.user._id)) {
      res.status(404);
      throw new Error('Project not found');
    }
    ['name', 'description', 'color'].forEach((key) => {
      if (req.body[key] !== undefined) project[key] = req.body[key];
    });
    res.json(await project.save());
  } catch (error) {
    next(error);
  }
};

export const deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project || !project.owner.equals(req.user._id)) {
      res.status(404);
      throw new Error('Project not found');
    }
    await Task.deleteMany({ project: project._id });
    await project.deleteOne();
    res.json({ message: 'Project removed' });
  } catch (error) {
    next(error);
  }
};
