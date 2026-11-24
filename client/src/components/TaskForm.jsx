import React, { useEffect, useRef, useState } from 'react';
import LabelEditor from './LabelEditor.jsx';
import { ISSUE_TYPES, STATUSES, STATUS_LABEL, labelsIn } from '../utils/issue.js';

// Dialog for creating an issue of any type. `defaults` can preset type, status and parent.
const TaskForm = ({ defaults = {}, members, tasks, sprints = [], onSubmit, onClose }) => {
  const [form, setForm] = useState({
    type: defaults.type || 'task',
    title: '',
    description: '',
    status: defaults.status || 'todo',
    priority: 'medium',
    dueDate: '',
    assignee: '',
    parent: defaults.parent || '',
    sprint: defaults.sprint || '',
    storyPoints: '',
  });
  const [labels, setLabels] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const changeType = (e) => {
    const type = e.target.value;
    // A parent chosen for one type is rarely valid for another, so clear it unless it still fits.
    const parent = tasks.find((t) => t._id === form.parent);
    const fits = parent && (type === 'subtask' ? !['epic', 'subtask'].includes(parent.type) : parent.type === 'epic');
    setForm({ ...form, type, parent: type !== 'epic' && fits ? form.parent : '' });
  };

  const parentOptions =
    form.type === 'subtask'
      ? tasks.filter((t) => !['epic', 'subtask'].includes(t.type))
      : form.type === 'epic'
        ? []
        : tasks.filter((t) => t.type === 'epic');
  const parentLabel = form.type === 'subtask' ? 'Parent issue *' : 'Epic';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Summary is required');
    if (form.type === 'subtask' && !form.parent) return setError('Pick a parent issue for the sub-task');
    setSaving(true);
    try {
      await onSubmit({
        type: form.type,
        title: form.title.trim(),
        description: form.description.trim(),
        status: form.status,
        priority: form.priority,
        dueDate: form.dueDate || undefined,
        assignee: form.assignee || undefined,
        parent: form.parent || undefined,
        sprint: form.type !== 'epic' && form.sprint ? form.sprint : undefined,
        storyPoints: form.type !== 'epic' && form.storyPoints !== '' ? Number(form.storyPoints) : undefined,
        tags: labels,
      });
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={handleSubmit} role="dialog" aria-label="Create issue">
        <h2>Create issue</h2>
        {error && <p className="error">{error}</p>}
        <label>
          Issue type
          <select name="type" value={form.type} onChange={changeType}>
            {Object.entries(ISSUE_TYPES).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Summary *
          <input ref={titleRef} name="title" value={form.title} onChange={handleChange} maxLength={120} />
        </label>
        <label>
          Description
          <textarea name="description" rows={4} value={form.description} onChange={handleChange} />
        </label>
        {form.type !== 'epic' && (
          <label>
            {parentLabel}
            <select name="parent" value={form.parent} onChange={handleChange}>
              <option value="">{form.type === 'subtask' ? 'Select…' : 'None'}</option>
              {parentOptions.map((t) => (
                <option key={t._id} value={t._id}>{t.key} {t.title}</option>
              ))}
            </select>
          </label>
        )}
        <div className="row">
          <label>
            Assignee
            <select name="assignee" value={form.assignee} onChange={handleChange}>
              <option value="">Unassigned</option>
              {members.map(({ user }) => (
                <option key={user._id} value={user._id}>{user.name}</option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select name="priority" value={form.priority} onChange={handleChange}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          <label>
            Due date
            <input name="dueDate" type="date" value={form.dueDate} onChange={handleChange} />
          </label>
        </div>
        <div className="field">
          <span className="field-label">Labels</span>
          <LabelEditor labels={labels} suggestions={labelsIn(tasks)} canEdit onChange={setLabels} listId="create-label-suggestions" />
        </div>
        {form.type !== 'epic' && (
          <div className="row row-2">
            <label>
              Sprint
              <select name="sprint" value={form.sprint} onChange={handleChange}>
                <option value="">Backlog</option>
                {sprints
                  .filter((sp) => sp.status !== 'completed')
                  .map((sp) => (
                    <option key={sp._id} value={sp._id}>{sp.name}{sp.status === 'active' ? ' (active)' : ''}</option>
                  ))}
              </select>
            </label>
            <label>
              Story points
              <input name="storyPoints" type="number" min="0" max="100" step="1" value={form.storyPoints} onChange={handleChange} />
            </label>
          </div>
        )}
        <label>
          Status
          <select name="status" value={form.status} onChange={handleChange}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn-subtle" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>Create</button>
        </div>
      </form>
    </div>
  );
};

export default TaskForm;
