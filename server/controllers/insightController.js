import Sprint from '../models/Sprint.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import * as v from '../utils/validators.js';
import { loadProject, HttpError } from '../utils/access.js';
import {
  buildForecast,
  buildHealth,
  buildWorkload,
  buildFlow,
  buildGraph,
  buildStandup,
  buildRetro,
  buildTimeTravel,
} from '../utils/insights.js';

// Plain issue objects with string ids and the assignee's name, which is what the maths in utils/insights.js expects.
const loadIssues = async (projectId, filter = {}) => {
  const docs = await Task.find({ project: projectId, ...filter }).select('-comments -decisions -description').lean();
  const people = await User.find({ _id: { $in: docs.map((d) => d.assignee).filter(Boolean) } }).select('name').lean();
  const names = new Map(people.map((p) => [String(p._id), p.name]));
  return docs.map((d) => ({
    ...d,
    _id: String(d._id),
    parent: d.parent ? String(d.parent) : undefined,
    sprint: d.sprint ? String(d.sprint) : undefined,
    assignee: d.assignee ? String(d.assignee) : undefined,
    blockedBy: (d.blockedBy || []).map(String),
    assigneeName: d.assignee ? names.get(String(d.assignee)) : undefined,
  }));
};

const projectOf = async (req) => {
  if (!v.isValidObjectId(req.query.project)) throw new HttpError(400, 'A valid project id is required');
  return loadProject(req.query.project, req.user);
};

const wrap = (fn) => async (req, res, next) => {
  try {
    res.json(await fn(req));
  } catch (error) {
    next(error);
  }
};

const sprintOf = async (req) => {
  const sprint = v.isValidObjectId(req.query.sprint) ? await Sprint.findById(req.query.sprint) : null;
  if (!sprint) throw new HttpError(404, 'Sprint not found');
  try {
    await loadProject(sprint.project, req.user);
  } catch (err) {
    throw err.status === 404 ? new HttpError(404, 'Sprint not found') : err;
  }
  return sprint;
};

export const getForecast = wrap(async (req) => {
  const project = await projectOf(req);
  return buildForecast(await loadIssues(project._id));
});

// Health of the active sprint (or a named one).
export const getHealth = wrap(async (req) => {
  const project = await projectOf(req);
  const sprint = req.query.sprint
    ? await sprintOf(req)
    : await Sprint.findOne({ project: project._id, status: 'active' });
  if (!sprint) return { sprint: null };
  const all = await loadIssues(project._id);
  const members = all.filter((i) => i.sprint === String(sprint._id));
  return {
    sprint: { _id: sprint._id, name: sprint.name, startDate: sprint.startDate, endDate: sprint.endDate, status: sprint.status },
    ...buildHealth(sprint, members, new Date(), all),
  };
});

export const getWorkload = wrap(async (req) => {
  const project = await projectOf(req);
  const ids = [project.owner, ...project.members.map((m) => m.user)];
  const users = await User.find({ _id: { $in: ids } }).select('name').lean();
  const members = users.map((u) => ({ _id: String(u._id), name: u.name }));
  const active = await Sprint.findOne({ project: project._id, status: 'active' });
  const issues = await loadIssues(project._id, active ? { sprint: active._id } : {});
  return { scope: active ? active.name : 'All open work', ...buildWorkload(issues, members) };
});

export const getFlow = wrap(async (req) => {
  const project = await projectOf(req);
  return buildFlow(await loadIssues(project._id));
});

export const getGraph = wrap(async (req) => {
  const project = await projectOf(req);
  return buildGraph(await loadIssues(project._id));
});

export const getStandup = wrap(async (req) => {
  const project = await projectOf(req);
  const days = Math.min(30, Math.max(1, parseInt(req.query.days, 10) || 1));
  return buildStandup(await loadIssues(project._id), new Date(), days);
});

export const getRetro = wrap(async (req) => {
  const sprint = await sprintOf(req);
  const issues = await loadIssues(sprint.project, { sprint: sprint._id });
  return buildRetro(sprint.toObject(), issues);
});

export const getTimeTravel = wrap(async (req) => {
  const project = await projectOf(req);
  const when = new Date(`${req.query.date}T23:59:59.999Z`);
  if (!v.isValidDateString(req.query.date) || Number.isNaN(when.getTime())) {
    throw new HttpError(400, 'Date must be formatted as YYYY-MM-DD');
  }
  return buildTimeTravel(await loadIssues(project._id), when);
});
