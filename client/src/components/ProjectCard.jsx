import React from 'react';

const ProjectCard = ({ project, active, onSelect }) => (
  <button
    className={`project-card${active ? ' active' : ''}`}
    style={{ borderLeft: `4px solid ${project.color}` }}
    onClick={() => onSelect(project._id)}
  >
    <strong>{project.name}</strong>
    {project.description && <small>{project.description}</small>}
  </button>
);

export default ProjectCard;
