import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../utils/format.js';

const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <nav className="navbar">
      <Link to="/" className="brand">flowboard</Link>
      {user ? (
        <div>
          <span className="avatar">{initials(user.name)}</span>
          <span>{user.name}</span>
          <button onClick={logout}>Log out</button>
        </div>
      ) : (
        <div>
          <Link to="/login">Log in</Link>
          <Link to="/register">Register</Link>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
