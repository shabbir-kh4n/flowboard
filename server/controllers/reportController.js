import Sprint from '../models/Sprint.js';
import Task from '../models/Task.js';
import * as v from '../utils/validators.js';
import { loadProject, HttpError } from '../utils/access.js';
import { buildBurndown, buildVelocity } from '../utils/reports.js';

export const getVelocity = async (req, res, next) => {
  try {
    if (!v.isValidObjectId(req.query.project)) throw new HttpError(400, 'A valid project id is required');
    await loadProject(req.query.project, req.user);
    const sprints = await Sprint.find({ project: req.query.project, status: 'completed' });
    res.json(buildVelocity(sprints));
  } catch (error) {
    next(error);
  }
};

export const getBurndown = async (req, res, next) => {
  try {
    const sprint = v.isValidObjectId(req.query.sprint) ? await Sprint.findById(req.query.sprint) : null;
    if (!sprint) throw new HttpError(404, 'Sprint not found');
    try {
      await loadProject(sprint.project, req.user);
    } catch (err) {
      throw err.status === 404 ? new HttpError(404, 'Sprint not found') : err;
    }
    if (sprint.status === 'planned') throw new HttpError(400, 'This sprint has not started yet');

    const meta = {
      sprint: { _id: sprint._id, name: sprint.name, goal: sprint.goal, status: sprint.status, startDate: sprint.startDate, endDate: sprint.endDate },
    };
    // Finished sprints are served from the snapshot taken at completion (open issues have since moved on).
    if (sprint.status === 'completed' && sprint.report?.burndown) {
      return res.json({ ...meta, ...sprint.report.burndown });
    }
    const issues = await Task.find({ sprint: sprint._id, type: { $ne: 'epic' } }).select(
      'storyPoints status completedAt sprintAddedAt updatedAt'
    );
    res.json({ ...meta, ...buildBurndown(sprint, issues, sprint.completedAt || new Date()) });
  } catch (error) {
    next(error);
  }
};
