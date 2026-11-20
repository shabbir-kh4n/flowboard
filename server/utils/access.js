import Project from '../models/Project.js';
import { isValidObjectId } from './validators.js';

// Project-level authorization helpers.
// Roles: admin (owner or promoted member), member (can edit issues), viewer (read only).

export const getRole = (project, userId) => {
  if (project.owner.equals(userId)) return 'admin';
  const membership = project.members.find((m) => m.user.equals(userId));
  return membership ? membership.role : null;
};

export const canWrite = (role) => role === 'admin' || role === 'member';

export const canManage = (role) => role === 'admin';

export const isTeamMember = (project, userId) => getRole(project, userId) !== null;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Loads a project the caller can see, or throws 404 so other people's project ids are not revealed.
// Pass write:true to also require edit rights, manage:true to require admin.
export const loadProject = async (projectId, user, { write = false, manage = false } = {}) => {
  const project = isValidObjectId(String(projectId)) ? await Project.findById(projectId) : null;
  const role = project && getRole(project, user._id);
  if (!project || !role) throw new HttpError(404, 'Project not found');
  if (manage && !canManage(role)) throw new HttpError(403, 'Only project admins can do that');
  if (write && !canWrite(role)) throw new HttpError(403, 'You have read-only access to this project');
  return project;
};
