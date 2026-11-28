import React, { useMemo, useState } from 'react';
import { parseQuickCreate } from '../utils/nl.js';

// One line to create an issue: "bug login fails on Safari, high, assign Meera, label auth".
// What was understood is previewed as chips before anything is saved.
const QuickCreate = ({ members, defaults = {}, onCreate }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => parseQuickCreate(text, { members }), [text, members]);

  const submit = async (e) => {
    e.preventDefault();
    if (!parsed.title || busy) return;
    setBusy(true);
    try {
      setError('');
      const { recognised, ...fields } = parsed;
      const body = { ...defaults, title: fields.title };
      if (fields.type) body.type = fields.type;
      if (fields.priority) body.priority = fields.priority;
      if (fields.assignee) body.assignee = fields.assignee;
      if (fields.tags.length) body.tags = fields.tags;
      if (fields.storyPoints !== null) body.storyPoints = fields.storyPoints;
      if (fields.dueDate) body.dueDate = fields.dueDate;
      if (body.type === 'subtask') throw new Error('Open a story to add sub-tasks to it.');
      await onCreate(body);
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="quick-create" onSubmit={submit}>
      <input
        aria-label="Quick create"
        placeholder='Quick create: "bug login fails on Safari, high, assign Meera, 3 pts, label auth, due friday"'
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="btn-primary" disabled={!parsed.title || busy}>Add</button>
      {(parsed.recognised.length > 0 || error) && (
        <div className="quick-preview">
          {parsed.recognised.map((r, i) => (
            <span key={`${r.kind}${i}`} className="chip">{r.kind}: {r.label}</span>
          ))}
          {error && <span className="error">{error}</span>}
        </div>
      )}
    </form>
  );
};

export default QuickCreate;
