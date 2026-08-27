import Project from '../models/Project.js';
import Task from '../models/Task.js';
import * as h from '../utils/helpers.js';
import * as v from '../utils/validators.js';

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
    if (!v.isValidProjectName(name)) {
      res.status(400);
      throw new Error('Project name must be 3-60 characters');
    }
    if (color !== undefined && !v.isValidHexColor(color)) {
      res.status(400);
      throw new Error('Color must be a hex value like #3b82f6');
    }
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
    Object.assign(project, h.pick(req.body, ['name', 'description', 'color']));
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
