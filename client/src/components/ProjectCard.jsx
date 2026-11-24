import React from 'react';

const ProjectCard = ({ project, active, onSelect }) => (
  <button
    className={`project-item${active ? ' active' : ''}`}
    onClick={() => onSelect(project._id)}
    title={project.description || project.name}
  >
    <span className="project-avatar" style={{ background: project.color }}>
      {project.name[0].toUpperCase()}
    </span>
    <span className="project-name">{project.name}</span>
  </button>
);

export default ProjectCard;
