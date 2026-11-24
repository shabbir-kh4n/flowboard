import React, { useState } from 'react';
import { MAX_LABELS, isValidLabel, normalizeLabel } from '../utils/issue.js';

// Labels on an issue, Jira style: a text field with a suggestion list on top, the chosen labels below it.
// Type to filter existing labels or create a new one. Anyone allowed to edit the issue can change labels
// at any time; viewers just see them.
const LabelEditor = ({ labels = [], suggestions = [], canEdit, onChange }) => {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const query = normalizeLabel(draft);
  const matches = suggestions.filter((s) => !labels.includes(s) && (!query || s.includes(query))).slice(0, 8);
  const canCreate = Boolean(query) && !suggestions.includes(query) && !labels.includes(query);
  const options = [...matches.map((label) => ({ label })), ...(canCreate ? [{ label: query, create: true }] : [])];

  const add = (raw) => {
    const label = normalizeLabel(raw);
    if (!label) {
      setDraft('');
      return;
    }
    if (!isValidLabel(label)) return setError('Labels need 2 to 24 characters: letters, digits and dashes.');
    if (labels.includes(label)) {
      setDraft('');
      return setError('');
    }
    if (labels.length >= MAX_LABELS) return setError(`An issue can have at most ${MAX_LABELS} labels.`);
    setError('');
    setDraft('');
    setActive(0);
    onChange([...labels, label]);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(options.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // inside the create dialog Enter must not submit the whole form
      add(open && options[active] ? options[active].label : draft);
    } else if (e.key === ',') {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Escape') {
      if (open) e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Backspace' && !draft && labels.length) {
      onChange(labels.slice(0, -1));
    }
  };

  return (
    <div className="label-editor">
      {canEdit && (
        <div className="label-box">
          <input
            className="label-input"
            placeholder="Add a label"
            aria-label="Add a label"
            autoComplete="off"
            role="combobox"
            aria-expanded={open && options.length > 0}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError('');
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              setOpen(false);
              if (draft.trim()) add(draft);
            }}
            onKeyDown={onKeyDown}
          />
          {open && options.length > 0 && (
            <ul className="label-suggest" role="listbox">
              {options.map((o, i) => (
                <li key={o.label}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    className={`label-option${i === active ? ' label-option-active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()} // keep focus in the input so blur does not fire first
                    onClick={() => add(o.label)}
                    onMouseEnter={() => setActive(i)}
                  >
                    {o.create ? <>Create <strong>{o.label}</strong></> : o.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && <span className="label-error">{error}</span>}
      <div className="tags">
        {labels.map((label) => (
          <span key={label} className="tag">
            {label}
            {canEdit && (
              <button
                type="button"
                className="tag-remove"
                aria-label={`Remove label ${label}`}
                onClick={() => onChange(labels.filter((l) => l !== label))}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {labels.length === 0 && <span className="muted">No labels</span>}
      </div>
    </div>
  );
};

export default LabelEditor;
