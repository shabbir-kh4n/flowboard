import React, { useEffect, useState } from 'react';
import { isoDate, toInputDate } from '../utils/issue.js';

const useEscape = (onClose) => {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
};

const Backdrop = ({ onClose, children }) => (
  <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    {children}
  </div>
);

// Create, edit or start a sprint. Starting fills in a two-week window when no dates are set.
export const SprintModal = ({ mode, sprint, onSubmit, onClose }) => {
  const starting = mode === 'start';
  const [form, setForm] = useState({
    name: sprint?.name || '',
    goal: sprint?.goal || '',
    startDate: toInputDate(sprint?.startDate) || (starting ? isoDate(0) : ''),
    endDate: toInputDate(sprint?.endDate) || (starting ? isoDate(14) : ''),
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEscape(onClose);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const titles = { create: 'Create sprint', edit: 'Edit sprint', start: 'Start sprint' };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() && mode !== 'create') return setError('Sprint name is required');
    if (starting && (!form.startDate || !form.endDate)) return setError('Start and end dates are required');
    setSaving(true);
    try {
      const data = { ...form, startDate: form.startDate || null, endDate: form.endDate || null };
      if (!data.name.trim()) delete data.name; // let the server pick a default name
      await onSubmit(data);
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Backdrop onClose={onClose}>
      <form className="modal" onSubmit={submit} role="dialog" aria-label={titles[mode]}>
        <h2>{titles[mode]}</h2>
        {error && <p className="error">{error}</p>}
        <label>
          Sprint name {mode !== 'create' && '*'}
          <input
            name="name"
            autoFocus
            maxLength={60}
            placeholder={mode === 'create' ? 'Leave blank for an automatic name' : ''}
            value={form.name}
            onChange={change}
          />
        </label>
        <label>
          Sprint goal
          <textarea name="goal" rows={2} maxLength={500} value={form.goal} onChange={change} />
        </label>
        <div className="row row-2">
          <label>
            Start date {starting && '*'}
            <input name="startDate" type="date" value={form.startDate} onChange={change} />
          </label>
          <label>
            End date {starting && '*'}
            <input name="endDate" type="date" value={form.endDate} onChange={change} />
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn-subtle" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {starting ? 'Start' : mode === 'edit' ? 'Save' : 'Create'}
          </button>
        </div>
      </form>
    </Backdrop>
  );
};

// Finish the active sprint and decide where unfinished issues go.
export const CompleteSprintModal = ({ sprint, issues, plannedSprints, onSubmit, onClose }) => {
  const done = issues.filter((t) => t.status === 'done').length;
  const open = issues.length - done;
  const [moveTo, setMoveTo] = useState('backlog');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEscape(onClose);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit(moveTo);
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Backdrop onClose={onClose}>
      <form className="modal" onSubmit={submit} role="dialog" aria-label="Complete sprint">
        <h2>Complete {sprint.name}</h2>
        {error && <p className="error">{error}</p>}
        <p>
          <strong>{done}</strong> completed {done === 1 ? 'issue' : 'issues'},{' '}
          <strong>{open}</strong> open {open === 1 ? 'issue' : 'issues'}.
        </p>
        {open > 0 && (
          <label>
            Move open issues to
            <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
              <option value="backlog">Backlog</option>
              {plannedSprints.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </label>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-subtle" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>Complete sprint</button>
        </div>
      </form>
    </Backdrop>
  );
};
