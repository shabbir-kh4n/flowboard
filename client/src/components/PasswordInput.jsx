import React, { useState } from 'react';

// Password field with a Show/Hide toggle. Accepts the usual input props.
const PasswordInput = ({ autoComplete = 'current-password', ...props }) => {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-field">
      <input {...props} type={visible ? 'text' : 'password'} autoComplete={autoComplete} />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible(!visible)}
        aria-pressed={visible}
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </span>
  );
};

export default PasswordInput;
