import React from 'react';
import { initials } from '../utils/format.js';
import { colorFor } from '../utils/issue.js';

// Circle with a person's initials; renders a dashed "unassigned" placeholder when there is no user.
const Avatar = ({ user, size = 24 }) => {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  if (!user) {
    return <span className="avatar avatar-empty" style={style} title="Unassigned">?</span>;
  }
  return (
    <span className="avatar" style={{ ...style, background: colorFor(user.name) }} title={user.name}>
      {initials(user.name)}
    </span>
  );
};

export default Avatar;
