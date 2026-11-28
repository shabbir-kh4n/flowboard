import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import StatusLozenge from './StatusLozenge.jsx';
import Avatar from './Avatar.jsx';
import { formatDate } from '../utils/format.js';
import { issuePath } from '../utils/issue.js';

// "Blocked by" / "Blocks": dependency links between issues.
export const Dependencies = ({ project, task, tasks, canEdit, onUpdate, onError }) => {
  const byId = new Map(tasks.map((t) => [t._id, t]));
  const blockers = (task.blockedBy || []).map((id) => byId.get(id)).filter(Boolean);
  const blocks = tasks.filter((t) => (t.blockedBy || []).includes(task._id));
  const waiting = blockers.filter((b) => b.status !== 'done');
  const candidates = tasks.filter((t) => t.type !== 'epic' && t._id !== task._id && !(task.blockedBy || []).includes(t._id));
  const set = async (ids) => {
    try {
      await onUpdate(task._id, { blockedBy: ids });
    } catch (err) {
      onError(err.message);
    }
  };
  const line = (t, extra) => (
    <li key={t._id}>
      <Link to={issuePath(project._id, t.key)} className="issue-key">{t.key}</Link>
      <span className="dep-title">{t.title}</span>
      <StatusLozenge status={t.status} />
      {extra}
    </li>
  );
  return (
    <section className="issue-section">
      <div className="section-head">
        <h3>Dependencies</h3>
        {waiting.length > 0 && task.status !== 'done' && <span className="pill pill-critical">Blocked by {waiting.length}</span>}
      </div>
      <h4 className="dep-h">Blocked by</h4>
      <ul className="dep-list">
        {blockers.map((b) =>
          line(
            b,
            canEdit && (
              <button className="link-btn" onClick={() => set(task.blockedBy.filter((id) => id !== b._id))}>Remove</button>
            )
          )
        )}
        {blockers.length === 0 && <li className="muted">Nothing blocks this issue.</li>}
      </ul>
      {canEdit && (
        <select
          className="filter"
          aria-label="Add a blocking issue"
          value=""
          onChange={(e) => e.target.value && set([...(task.blockedBy || []), e.target.value])}
        >
          <option value="">+ Add a blocking issue…</option>
          {candidates.map((t) => (
            <option key={t._id} value={t._id}>{t.key} {t.title}</option>
          ))}
        </select>
      )}
      {blocks.length > 0 && (
        <>
          <h4 className="dep-h">Blocks</h4>
          <ul className="dep-list">{blocks.map((t) => line(t))}</ul>
        </>
      )}
    </section>
  );
};

// A short "we decided X because Y" log that stays attached to the issue.
export const Decisions = ({ decisions, canEdit, onAdd, onDelete, onError }) => {
  const [text, setText] = useState('');
  const [why, setWhy] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await onAdd(text.trim(), why.trim());
      setText('');
      setWhy('');
    } catch (err) {
      onError(err.message);
    }
  };
  return (
    <section className="issue-section">
      <h3>Decisions</h3>
      {canEdit && (
        <form className="decision-form" onSubmit={submit}>
          <input placeholder="What was decided?" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
          <textarea rows={2} placeholder="Why? (optional)" value={why} onChange={(e) => setWhy(e.target.value)} />
          <button type="submit" className="btn-primary" disabled={!text.trim()}>Log decision</button>
        </form>
      )}
      <ul className="decision-list">
        {decisions.map((d) => (
          <li key={d._id}>
            <Avatar user={d.author} size={28} />
            <div>
              <strong>{d.text}</strong>
              {d.why && <p>{d.why}</p>}
              <span className="muted small">{d.author?.name} · {formatDate(d.createdAt)}</span>{' '}
              {canEdit && <button className="link-btn" onClick={() => onDelete(d._id).catch((err) => onError(err.message))}>Delete</button>}
            </div>
          </li>
        ))}
        {decisions.length === 0 && <li className="muted">No decisions logged on this issue.</li>}
      </ul>
    </section>
  );
};

export const describeActivity = (e) => {
  if (e.kind === 'comment') return `commented: ${e.text.length > 90 ? `${e.text.slice(0, 90)}…` : e.text}`;
  if (e.kind === 'decision') return `logged a decision: ${e.text}`;
  if (e.field === 'created') return 'created the issue';
  if (e.field === 'blocked by') return `changed blockers (${e.from} to ${e.to})`;
  if (e.field === 'status') return e.from ? `moved from ${e.from} to ${e.to}` : `moved to ${e.to}`;
  return `changed ${e.field} from ${e.from || 'none'} to ${e.to || 'none'}`;
};

// Everything that ever happened to the issue, newest first.
export const Activity = ({ activity }) => {
  const [all, setAll] = useState(false);
  const shown = all ? activity : activity.slice(0, 8);
  return (
    <section className="issue-section">
      <h3>Activity</h3>
      <ul className="timeline">
        {shown.map((e, i) => (
          <li key={`${e.at}-${i}`} className={`tl-${e.kind}`}>
            <span className="tl-dot" aria-hidden="true" />
            <div>
              <strong>{e.by?.name || 'Someone'}</strong> {describeActivity(e)}
              <div className="muted small">{formatDate(e.at)}</div>
            </div>
          </li>
        ))}
        {activity.length === 0 && <li className="muted">No activity yet.</li>}
      </ul>
      {activity.length > 8 && (
        <button className="link-btn" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${activity.length}`}</button>
      )}
    </section>
  );
};
