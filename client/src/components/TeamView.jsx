import React, { useState } from 'react';
import { api } from '../services/api.js';
import Avatar from './Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES } from '../utils/issue.js';

// Project team: who can see and edit this project, and in what role.
const TeamView = ({ project, members, isAdmin, onChange, onLeave }) => {
  const { user: me } = useAuth();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [error, setError] = useState('');
  const base = `/projects/${project._id}/members`;

  const run = async (fn) => {
    try {
      setError('');
      await fn();
    } catch (err) {
      setError(err.message);
    }
  };

  const add = (e) => {
    e.preventDefault();
    run(async () => {
      onChange(await api.post(base, { email, role }));
      setEmail('');
    });
  };
  const changeRole = (userId, next) => run(async () => onChange(await api.put(`${base}/${userId}`, { role: next })));
  const remove = (userId, name) =>
    run(async () => {
      if (!window.confirm(`Remove ${name} from this project? Their issues will become unassigned.`)) return;
      onChange(await api.delete(`${base}/${userId}`));
    });
  const leave = () =>
    run(async () => {
      if (!window.confirm(`Leave "${project.name}"?`)) return;
      await api.delete(`${base}/${me._id}`);
      onLeave();
    });

  return (
    <div className="team">
      <p className="muted">
        {members.length} {members.length === 1 ? 'person' : 'people'} on this project.
        Admins manage the team, members edit issues, viewers can only read.
      </p>
      {error && <p className="error banner">{error}</p>}

      {isAdmin && (
        <form className="team-add" onSubmit={add}>
          <input
            type="email"
            required
            placeholder="Add a teammate by email (they must have registered)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {Object.entries(ROLES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <button className="btn-primary" type="submit">Add</button>
        </form>
      )}

      <ul className="team-list">
        {members.map(({ user, role: memberRole, isOwner }) => (
          <li key={user._id}>
            <Avatar user={user} size={32} />
            <div className="team-who">
              <strong>{user.name}{user._id === me._id && ' (you)'}</strong>
              <span className="muted">{user.email}</span>
            </div>
            {isOwner ? (
              <span className="lozenge">Owner</span>
            ) : isAdmin ? (
              <>
                <select value={memberRole} onChange={(e) => changeRole(user._id, e.target.value)}>
                  {Object.entries(ROLES).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <button className="btn-subtle" onClick={() => remove(user._id, user.name)}>Remove</button>
              </>
            ) : (
              <>
                <span className="lozenge">{ROLES[memberRole]}</span>
                {user._id === me._id && <button className="btn-subtle" onClick={leave}>Leave</button>}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TeamView;
