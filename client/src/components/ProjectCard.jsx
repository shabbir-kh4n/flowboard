import React from 'react';
import { truncate } from '../utils/format.js';

const ProjectCard = ({ project, active, onSelect }) => (
  <button
    className={`project-card${active ? ' active' : ''}`}
    style={{ borderLeft: `4px solid ${project.color}` }}
    onClick={() => onSelect(project._id)}
  >
    <strong>{project.name}</strong>
    {project.description && <small>{truncate(project.description, 60)}</small>}
  </button>
);

export default ProjectCard;
