import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../utils/format.js';

const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <nav className="navbar">
      <Link to="/" className="brand">
        <span className="logo">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="#fff">
            <rect x="1" y="1" width="3.5" height="12" rx="1" />
            <rect x="5.5" y="1" width="3.5" height="8" rx="1" />
            <rect x="10" y="1" width="3" height="5" rx="1" />
          </svg>
        </span>
        flowboard
      </Link>
      <div className="nav-right">
        {user ? (
          <>
            <span className="avatar" title={user.name}>{initials(user.name)}</span>
            <button className="btn-subtle" onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
