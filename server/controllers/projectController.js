import Project from '../models/Project.js';
import Task from '../models/Task.js';
import Sprint from '../models/Sprint.js';
import User from '../models/User.js';
import * as h from '../utils/helpers.js';
import * as v from '../utils/validators.js';
import { getRole, canManage, HttpError } from '../utils/access.js';

const withRole = (project, userId) => ({
  ...project.toObject(),
  myRole: getRole(project, userId),
});

// Loads a project the user can see, or throws 404 (so ids of others' projects are not revealed).
const loadProject = async (id, user, { manage = false } = {}) => {
  const project = v.isValidObjectId(id) ? await Project.findById(id) : null;
  const role = project && getRole(project, user._id);
  if (!project || !role || (manage && !canManage(role))) {
    throw new HttpError(404, 'Project not found');
  }
  return project;
};

export const getProjects = async (req, res, next) => {
  try {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
    }).sort('-createdAt');
    res.json(projects.map((p) => withRole(p, req.user._id)));
  } catch (error) {
    next(error);
  }
};

export const getProject = async (req, res, next) => {
  try {
    res.json(withRole(await loadProject(req.params.id, req.user), req.user._id));
  } catch (error) {
    next(error);
  }
};

export const createProject = async (req, res, next) => {
  try {
    const { name, description, color } = req.body;
    if (!v.isValidProjectName(name)) throw new HttpError(400, 'Project name must be 3-60 characters');
    if (color !== undefined && !v.isValidHexColor(color)) {
      throw new HttpError(400, 'Color must be a hex value like #3b82f6');
    }
    const key = req.body.key ? String(req.body.key).toUpperCase() : h.makeProjectKey(name);
    if (!v.isValidProjectKey(key)) {
      throw new HttpError(400, 'Project key must be 2-10 letters/digits, starting with a letter');
    }
    const project = await Project.create({
      name: name.trim(),
      key,
      description,
      color,
      owner: req.user._id,
    });
    res.status(201).json(withRole(project, req.user._id));
  } catch (error) {
    next(error);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const project = await loadProject(req.params.id, req.user, { manage: true });
    const changes = h.pick(req.body, ['name', 'description', 'color']);
    if ('name' in changes && !v.isValidProjectName(changes.name)) {
      throw new HttpError(400, 'Project name must be 3-60 characters');
    }
    if ('color' in changes && !v.isValidHexColor(changes.color)) {
      throw new HttpError(400, 'Color must be a hex value like #3b82f6');
    }
    Object.assign(project, changes);
    res.json(withRole(await project.save(), req.user._id));
  } catch (error) {
    next(error);
  }
};

export const deleteProject = async (req, res, next) => {
  try {
    const project = await loadProject(req.params.id, req.user);
    if (!project.owner.equals(req.user._id)) throw new HttpError(404, 'Project not found');
    await Task.deleteMany({ project: project._id });
    await Sprint.deleteMany({ project: project._id });
    await project.deleteOne();
    res.json({ message: 'Project removed' });
  } catch (error) {
    next(error);
  }
};

/* ---------- Team members ---------- */

const memberList = async (project) => {
  await project.populate([
    { path: 'owner', select: 'name email' },
    { path: 'members.user', select: 'name email' },
  ]);
  return [
    { user: project.owner, role: 'admin', isOwner: true },
    ...project.members
      .filter((m) => m.user)
      .map((m) => ({ user: m.user, role: m.role, isOwner: false })),
  ];
};

export const getMembers = async (req, res, next) => {
  try {
    res.json(await memberList(await loadProject(req.params.id, req.user)));
  } catch (error) {
    next(error);
  }
};

export const addMember = async (req, res, next) => {
  try {
    const project = await loadProject(req.params.id, req.user, { manage: true });
    const email = String(req.body.email || '').toLowerCase().trim();
    const role = req.body.role ?? 'member';
    if (!v.isValidEmail(email)) throw new HttpError(400, 'A valid email is required');
    if (!v.isValidRole(role)) throw new HttpError(400, 'Invalid role');
    const user = await User.findOne({ email });
    if (!user) throw new HttpError(404, 'No user with that email. Ask them to register first.');
    if (getRole(project, user._id)) throw new HttpError(400, 'That user is already on the team');
    project.members.push({ user: user._id, role });
    await project.save();
    res.status(201).json(await memberList(project));
  } catch (error) {
    next(error);
  }
};

export const updateMember = async (req, res, next) => {
  try {
    const project = await loadProject(req.params.id, req.user, { manage: true });
    if (!v.isValidRole(req.body.role)) throw new HttpError(400, 'Invalid role');
    const member = project.members.find((m) => m.user.equals(req.params.userId));
    if (!member) throw new HttpError(404, 'Member not found');
    member.role = req.body.role;
    await project.save();
    res.json(await memberList(project));
  } catch (error) {
    next(error);
  }
};

export const removeMember = async (req, res, next) => {
  try {
    const project = await loadProject(req.params.id, req.user);
    const isSelf = req.user._id.equals(req.params.userId);
    if (!isSelf && !canManage(getRole(project, req.user._id))) {
      throw new HttpError(403, 'Only project admins can remove members');
    }
    if (!project.members.some((m) => m.user.equals(req.params.userId))) {
      throw new HttpError(404, 'Member not found');
    }
    project.members = project.members.filter((m) => !m.user.equals(req.params.userId));
    await project.save();
    // Unassign their open issues in this project.
    await Task.updateMany(
      { project: project._id, assignee: req.params.userId },
      { $unset: { assignee: 1 } }
    );
    res.json(await memberList(project));
  } catch (error) {
    next(error);
  }
};
