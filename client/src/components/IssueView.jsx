import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import TypeIcon from './TypeIcon.jsx';
import Avatar from './Avatar.jsx';
import IssueRow from './IssueRow.jsx';
import PriorityIcon from './PriorityIcon.jsx';
import LabelEditor from './LabelEditor.jsx';
import { Dependencies, Decisions, Activity } from './IssueInsights.jsx';
import { formatDate, percent } from '../utils/format.js';
import { ISSUE_TYPES, STATUSES, STATUS_LABEL, ancestorsOf, childrenOf, issuePath, labelsIn } from '../utils/issue.js';

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

// The whole issue as a page (not a dialog): breadcrumb through every parent, editable fields,
// the child-issue tree, and comments. Pure view: all data and actions come in as props.
const IssueView = ({
  project,
  task,
  tasks,
  members,
  sprints = [],
  comments = [],
  decisions = [],
  activity = [],
  onAddDecision = async () => {},
  onDeleteDecision = async () => {},
  canEdit,
  onUpdate,
  onRemove,
  onCreate,
  onAddComment,
  onDeleteComment,
}) => {
  const navigate = useNavigate();
  const byId = useMemo(() => new Map(tasks.map((t) => [t._id, t])), [tasks]);
  const ancestors = ancestorsOf(task, byId);
  const children = childrenOf(task, tasks);
  const parent = ancestors[ancestors.length - 1];
  const doneChildren = children.filter((c) => c.status === 'done').length;

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [points, setPoints] = useState(task.storyPoints ?? '');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  // Reset the editors when navigating to another issue.
  useEffect(() => {
    setTitle(task.title);
    setDescription(task.description || '');
    setPoints(task.storyPoints ?? '');
    setDraft('');
    setError('');
  }, [task._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn) => {
    try {
      setError('');
      await fn();
    } catch (err) {
      setError(err.message);
    }
  };
  const save = (changes) => run(() => onUpdate(task._id, changes));
  const open = (id) => {
    const target = byId.get(id);
    if (target) navigate(issuePath(project._id, target.key));
  };

  const dirtyDescription = description !== (task.description || '');
  const parentOptions =
    task.type === 'subtask'
      ? tasks.filter((t) => !['epic', 'subtask'].includes(t.type))
      : tasks.filter((t) => t.type === 'epic');
  const childLabel = task.type === 'epic' ? 'Child issues' : 'Sub-tasks';

  const remove = () =>
    run(async () => {
      const extra =
        task.type === 'epic' ? ' Its issues will be kept.' : children.length ? ' Its sub-tasks will be deleted too.' : '';
      if (!window.confirm(`Delete ${task.key}?${extra}`)) return;
      await onRemove(task._id);
    });

  const submitComment = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    run(async () => {
      await onAddComment(draft);
      setDraft('');
    });
  };

  return (
    <div className="issue-page">
      <nav className="issue-crumbs" aria-label="Breadcrumb">
        <Link to="/">Projects</Link>
        <span className="muted">/</span>
        <Link to={`/projects/${project._id}`}>{project.name}</Link>
        {ancestors.map((a) => (
          <React.Fragment key={a._id}>
            <span className="muted">/</span>
            <Link to={issuePath(project._id, a.key)} className="crumb" title={a.title}>
              <TypeIcon type={a.type} /> {a.key}
            </Link>
          </React.Fragment>
        ))}
        <span className="muted">/</span>
        <span className="crumb crumb-current">
          <TypeIcon type={task.type} /> {task.key}
        </span>
      </nav>

      {error && <p className="error banner">{error}</p>}

      <div className="issue-grid">
        <main className="issue-main">
          {parent && (
            <Link to={issuePath(project._id, parent.key)} className="parent-line">
              <TypeIcon type={parent.type} /> <span className="issue-key">{parent.key}</span> {parent.title}
            </Link>
          )}
          <input
            className="title-input"
            aria-label="Summary"
            value={title}
            disabled={!canEdit}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title.trim() !== task.title && save({ title: title.trim() })}
          />

          <div className="issue-actions">
            <select
              className={`status-select status-${task.status}`}
              aria-label="Status"
              value={task.status}
              disabled={!canEdit}
              onChange={(e) => save({ status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_LABEL[s]}</option>
              ))}
            </select>
            {canEdit && task.type === 'epic' && (
              <button className="btn-subtle" onClick={() => onCreate({ type: 'story', parent: task._id })}>
                + Add child issue
              </button>
            )}
            {canEdit && task.type !== 'epic' && task.type !== 'subtask' && (
              <button className="btn-subtle" onClick={() => onCreate({ type: 'subtask', parent: task._id })}>
                + Add sub-task
              </button>
            )}
            <span className="grow" />
            {canEdit && <button className="btn-subtle" onClick={remove}>Delete</button>}
          </div>

          <section className="issue-section">
            <h3>Description</h3>
            <textarea
              className="description"
              rows={Math.min(Math.max(description.split('\n').length + 1, 4), 16)}
              value={description}
              disabled={!canEdit}
              placeholder={canEdit ? 'Add a description…' : 'No description'}
              onChange={(e) => setDescription(e.target.value)}
            />
            {dirtyDescription && (
              <div className="desc-actions">
                <button className="btn-primary" onClick={() => save({ description })}>Save</button>
                <button className="btn-subtle" onClick={() => setDescription(task.description || '')}>Cancel</button>
              </div>
            )}
          </section>

          {task.type !== 'subtask' && (
            <section className="issue-section">
              <div className="section-head">
                <h3>{childLabel}</h3>
                {children.length > 0 && (
                  <span className="muted">
                    {doneChildren} of {children.length} done · {percent(doneChildren, children.length)}%
                  </span>
                )}
              </div>
              {children.length > 0 && (
                <div className="progress wide-progress" aria-hidden="true">
                  <div className="progress-bar" style={{ width: `${percent(doneChildren, children.length)}%` }} />
                </div>
              )}
              <ul className="child-list">
                {children.map((c) => (
                  <li key={c._id}>
                    <IssueRow task={c} subs={childrenOf(c, tasks)} onOpen={open} />
                  </li>
                ))}
                {children.length === 0 && (
                  <li className="muted pad">
                    {task.type === 'epic' ? 'No child issues yet.' : 'No sub-tasks yet.'}
                  </li>
                )}
              </ul>
            </section>
          )}

          {task.type !== 'epic' && (
            <Dependencies project={project} task={task} tasks={tasks} canEdit={canEdit} onUpdate={onUpdate} onError={setError} />
          )}
          <Decisions decisions={decisions} canEdit={canEdit} onAdd={onAddDecision} onDelete={onDeleteDecision} onError={setError} />

          <section className="issue-section">
            <h3>Comments</h3>
            {canEdit && (
              <form className="comment-form" onSubmit={submitComment}>
                <textarea rows={2} placeholder="Add a comment…" value={draft} onChange={(e) => setDraft(e.target.value)} />
                <button type="submit" className="btn-primary" disabled={!draft.trim()}>Save</button>
              </form>
            )}
            <ul className="comments">
              {[...comments].reverse().map((c) => (
                <li key={c._id}>
                  <Avatar user={c.author} size={28} />
                  <div>
                    <strong>{c.author?.name || 'Unknown'}</strong>{' '}
                    <span className="muted">{formatDate(c.createdAt)}</span>
                    <p>{c.body}</p>
                    {canEdit && (
                      <button className="link-btn" onClick={() => run(() => onDeleteComment(c._id))}>Delete</button>
                    )}
                  </div>
                </li>
              ))}
              {comments.length === 0 && <li className="muted">No comments yet.</li>}
            </ul>
          </section>

          <Activity activity={activity} />
        </main>

        <aside className="issue-side">
          <h3>Details</h3>
          <label>
            Assignee
            <select
              value={task.assignee?._id || ''}
              disabled={!canEdit}
              onChange={(e) => save({ assignee: e.target.value || null })}
            >
              <option value="">Unassigned</option>
              {members.map(({ user }) => (
                <option key={user._id} value={user._id}>{user.name}</option>
              ))}
            </select>
          </label>
          <label>
            Reporter
            <select
              value={task.reporter?._id || ''}
              disabled={!canEdit}
              onChange={(e) => save({ reporter: e.target.value })}
            >
              {/* Keep a former teammate selectable so the current value always displays. */}
              {task.reporter && !members.some(({ user }) => user._id === task.reporter._id) && (
                <option value={task.reporter._id}>{task.reporter.name}</option>
              )}
              {members.map(({ user }) => (
                <option key={user._id} value={user._id}>{user.name}</option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select value={task.priority} disabled={!canEdit} onChange={(e) => save({ priority: e.target.value })}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>
              ))}
            </select>
            <span className="side-icon"><PriorityIcon priority={task.priority} /></span>
          </label>
          <label>
            Due date
            <input
              type="date"
              value={task.dueDate ? task.dueDate.slice(0, 10) : ''}
              disabled={!canEdit}
              onChange={(e) => save({ dueDate: e.target.value || null })}
            />
          </label>
          {task.type !== 'epic' && (
            <>
              <label>
                Sprint
                <select
                  value={task.sprint || ''}
                  disabled={!canEdit || task.type === 'subtask'}
                  title={task.type === 'subtask' ? 'Sub-tasks follow their parent issue' : ''}
                  onChange={(e) => save({ sprint: e.target.value || null })}
                >
                  <option value="">Backlog</option>
                  {sprints
                    .filter((sp) => sp.status !== 'completed' || sp._id === task.sprint)
                    .map((sp) => (
                      <option key={sp._id} value={sp._id} disabled={sp.status === 'completed'}>
                        {sp.name}{sp.status === 'active' ? ' (active)' : sp.status === 'completed' ? ' (completed)' : ''}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Story points
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={points}
                  disabled={!canEdit}
                  onChange={(e) => setPoints(e.target.value)}
                  onBlur={() => {
                    const next = points === '' ? null : Number(points);
                    if (next !== (task.storyPoints ?? null)) save({ storyPoints: next });
                  }}
                />
              </label>
              <label>
                {task.type === 'subtask' ? 'Parent issue' : 'Epic'}
                <select
                  value={task.parent || ''}
                  disabled={!canEdit}
                  onChange={(e) => save({ parent: e.target.value || null })}
                >
                  <option value="">None</option>
                  {parentOptions.map((t) => (
                    <option key={t._id} value={t._id}>{t.key} {t.title}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <div className="field">
            <span className="field-label">Labels</span>
            <LabelEditor
              labels={task.tags || []}
              suggestions={labelsIn(tasks)}
              canEdit={canEdit}
              onChange={(tags) => save({ tags })}
            />
          </div>
          <dl className="meta">
            <dt>Type</dt>
            <dd><TypeIcon type={task.type} /> {ISSUE_TYPES[task.type]?.label}</dd>
            <dt>Created</dt>
            <dd>{task.createdAt ? formatDate(task.createdAt) : '-'}</dd>
            <dt>Updated</dt>
            <dd>{task.updatedAt ? formatDate(task.updatedAt) : '-'}</dd>
          </dl>
        </aside>
      </div>
    </div>
  );
};

export default IssueView;
