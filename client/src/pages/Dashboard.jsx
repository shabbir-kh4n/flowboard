import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTasks } from '../hooks/useTasks.js';
import { useSprints } from '../hooks/useSprints.js';
import ProjectCard from '../components/ProjectCard.jsx';
import TaskForm from '../components/TaskForm.jsx';
import Board from '../components/Board.jsx';
import BacklogView from '../components/BacklogView.jsx';
import EpicsView from '../components/EpicsView.jsx';
import ReportsView from '../components/ReportsView.jsx';
import TeamView from '../components/TeamView.jsx';
import InsightsView from '../components/InsightsView.jsx';
import DependencyGraph from '../components/DependencyGraph.jsx';
import RitualsView from '../components/RitualsView.jsx';
import MyDay from '../components/MyDay.jsx';
import QuickCreate from '../components/QuickCreate.jsx';
import { useInsight } from '../hooks/useInsight.js';
import { parseSmartSearch, matchesSmartSearch } from '../utils/nl.js';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal.jsx';
import Avatar from '../components/Avatar.jsx';
import { clamp, percent, pluralize } from '../utils/format.js';
import { ISSUE_TYPES, canEditRole, epicIdOf, daysLeft, sumPoints, issuePath, labelsIn } from '../utils/issue.js';
import { formatDate } from '../utils/format.js';

const TABS = [
  ['myday', 'My Day'],
  ['board', 'Board'],
  ['backlog', 'Backlog'],
  ['epics', 'Epics'],
  ['reports', 'Reports'],
  ['insights', 'Insights'],
  ['dependencies', 'Dependencies'],
  ['rituals', 'Rituals'],
  ['team', 'Team'],
];
// Simple view hides the heavier tabs so casual users only see what they need.
const SIMPLE_TABS = ['myday', 'board', 'backlog', 'team'];

const readSimple = () => {
  try {
    return localStorage.getItem('flowboard.simple') === '1';
  } catch {
    return false;
  }
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  // The project and tab live in the URL (/projects/:projectId/:tab), so links, refresh and the back
  // button from an issue page all land where you left off.
  const { projectId, tab: tabParam } = useParams();
  const activeId = projectId || null;
  const tab = TABS.some(([id]) => id === tabParam) ? tabParam : 'board';
  const [projects, setProjects] = useState([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [members, setMembers] = useState([]);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [simple, setSimple] = useState(readSimple);
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(null); // defaults for the create dialog, or null
  const [filters, setFilters] = useState({ search: '', assignee: '', type: '', epic: '', label: '' });
  const { tasks, loading, error, addTask, updateTask, removeTask, reload } = useTasks(activeId);
  const sprintApi = useSprints(activeId);
  const toggleSimple = () => {
    const next = !simple;
    setSimple(next);
    try {
      localStorage.setItem('flowboard.simple', next ? '1' : '0');
    } catch {
      /* the preference just will not be remembered */
    }
  };
  const { sprints } = sprintApi;
  const [boardSprint, setBoardSprint] = useState(null); // null = follow the active sprint

  const active = projects.find((p) => p._id === activeId);
  const role = active?.myRole;
  const canEdit = canEditRole(role);
  const byId = useMemo(() => new Map(tasks.map((t) => [t._id, t])), [tasks]);
  const epics = tasks.filter((t) => t.type === 'epic');
  const activeSprint = sprints.find((s) => s.status === 'active');
  // The board shows the active sprint by default; "all" shows every issue regardless of sprint.
  const viewSprint = boardSprint ?? (activeSprint ? activeSprint._id : 'all');
  const sprintShown = sprints.find((s) => s._id === viewSprint);
  // Epics live in the Epics tab, so they are never on the board.
  const work = tasks.filter((t) => t.type !== 'epic' && (viewSprint === 'all' || t.sprint === viewSprint));
  const done = work.filter((t) => t.status === 'done').length;
  const progress = clamp(percent(done, work.length), 0, 100);
  const left = sprintShown?.status === 'active' ? daysLeft(sprintShown.endDate) : null;
  const health = useInsight(
    activeId && tab === 'board' && sprintShown?.status === 'active' ? `/insights/health?project=${activeId}` : null,
    [tasks]
  );

  // The search box understands plain language: "my overdue bugs", "blocked", "#auth", "meera's stories".
  const smart = useMemo(() => parseSmartSearch(filters.search, { members }), [filters.search, members]);
  const visible = work.filter((t) => {
    const f = filters;
    if (f.search.trim() && !matchesSmartSearch(t, smart, { meId: user._id, byId })) return false;
    if (f.assignee === 'unassigned' && t.assignee) return false;
    if (f.assignee && f.assignee !== 'unassigned' && t.assignee?._id !== f.assignee) return false;
    if (f.type && t.type !== f.type) return false;
    if (f.epic && epicIdOf(t, byId) !== f.epic) return false;
    if (f.label && !(t.tags || []).includes(f.label)) return false;
    return true;
  });
  const filtering = Object.values(filters).some(Boolean);

  useEffect(() => {
    api
      .get('/projects')
      .then(setProjects)
      .catch(() => setProjects([]))
      .finally(() => setProjectsLoaded(true));
  }, []);

  // Land on the first project when the URL names none (or one that is not yours).
  useEffect(() => {
    if (!projectsLoaded || projects.some((p) => p._id === activeId)) return;
    navigate(projects.length ? `/projects/${projects[0]._id}` : '/', { replace: true });
  }, [projectsLoaded, projects, activeId, navigate]);

  useEffect(() => {
    setFilters({ search: '', assignee: '', type: '', epic: '', label: '' });
    setBoardSprint(null);
    setMembers([]);
    if (activeId) api.get(`/projects/${activeId}/members`).then(setMembers).catch(() => {});
  }, [activeId]);

  const guarded = (fn) => async (...args) => {
    try {
      setFormError('');
      return await fn(...args);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const createProject = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      setFormError('');
      const project = await api.post('/projects', { name: name.trim() });
      setProjects((prev) => [project, ...prev]);
      navigate(`/projects/${project._id}`);
      setName('');
      setAdding(false);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const dropProject = (id) => {
    const rest = projects.filter((p) => p._id !== id);
    setProjects(rest);
    navigate(rest.length ? `/projects/${rest[0]._id}` : '/', { replace: true });
  };

  const openIssue = (id) => {
    const target = byId.get(id);
    if (target) navigate(issuePath(activeId, target.key));
  };

  // Runs after the user typed "confirm" in the dialog; errors are shown inside the dialog.
  const deleteProject = async () => {
    await api.delete(`/projects/${activeId}`);
    dropProject(activeId);
  };

  // New issues made from the board land in the sprint being viewed (unless it is finished).
  const openCreate = (extra = {}) =>
    setCreating({
      ...(tab === 'board' && sprintShown && sprintShown.status !== 'completed' ? { sprint: sprintShown._id } : {}),
      ...extra,
    });
  const moveIssue = async (id, sprint) => {
    await updateTask(id, { sprint });
    await reload(); // sub-tasks travel with their parent
  };

  const setFilter = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });
  const isOwner = members.some((m) => m.isOwner && m.user._id === user._id);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-head">
          <span>Projects</span>
          <button className="icon-btn" title="New project" aria-label="New project" onClick={() => setAdding(!adding)}>
            +
          </button>
        </div>
        {adding && (
          <form className="project-form" onSubmit={createProject}>
            <input
              autoFocus
              placeholder="Project name (3+ chars)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="btn-primary">Add</button>
          </form>
        )}
        <nav className="project-list">
          {projects.map((p) => (
            <ProjectCard key={p._id} project={p} active={p._id === activeId} onSelect={(id) => navigate(`/projects/${id}`)} />
          ))}
        </nav>
        {projects.length === 0 && !adding && <p className="muted pad">No projects yet.</p>}
      </aside>

      <main className="content">
        {formError && <p className="error banner">{formError}</p>}
        {active ? (
          <>
            <div className="breadcrumb">Projects / {active.name}</div>
            <div className="board-header">
              <h1>
                {active.name} <span className="project-key">{active.key}</span>
              </h1>
              <div className="header-actions">
                <div className="avatar-stack">
                  {members.slice(0, 5).map(({ user }) => (
                    <Avatar key={user._id} user={user} size={28} />
                  ))}
                </div>
                {isOwner && (
                  <button className="btn-danger-outline" onClick={() => setConfirmingDelete(true)}>
                    Delete project
                  </button>
                )}
                {canEdit && <button className="btn-primary" onClick={() => openCreate()}>Create</button>}
              </div>
            </div>

            <div className="tabs" role="tablist">
              {TABS.filter(([id]) => !simple || SIMPLE_TABS.includes(id) || id === tab).map(([id, label]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  className={`tab${tab === id ? ' tab-active' : ''}`}
                  onClick={() => navigate(`/projects/${activeId}/${id}`)}
                >
                  {label}
                </button>
              ))}
              <span className="grow" />
              <button className="btn-subtle view-toggle" onClick={toggleSimple} title="Hide the advanced tabs">
                {simple ? 'Show all tabs' : 'Simple view'}
              </button>
            </div>

            {error && <p className="error banner">{error}</p>}
            {!canEdit && <p className="muted banner">You have read-only access to this project.</p>}

            {tab === 'board' && (
              <>
                <div className="sprint-bar">
                  <select
                    className="filter"
                    aria-label="Sprint"
                    value={viewSprint}
                    onChange={(e) => setBoardSprint(e.target.value)}
                  >
                    {activeSprint && <option value={activeSprint._id}>{activeSprint.name} (active)</option>}
                    <option value="all">All issues</option>
                    {sprints
                      .filter((sp) => sp.status !== 'active')
                      .map((sp) => (
                        <option key={sp._id} value={sp._id}>
                          {sp.name} ({sp.status})
                        </option>
                      ))}
                  </select>
                  {health.data?.sprint && sprintShown?.status === 'active' && (
                    <button
                      className={`health-pill pill-${health.data.level}`}
                      title={health.data.warnings.join('\n') || 'No warnings'}
                      onClick={() => navigate(`/projects/${activeId}/insights`)}
                    >
                      Health {health.data.score} · {health.data.level.replace('-', ' ')}
                    </button>
                  )}
                  {sprintShown ? (
                    <span className="muted">
                      {sprintShown.startDate && `${formatDate(sprintShown.startDate)} – ${formatDate(sprintShown.endDate)}`}
                      {left !== null && ` · ${left >= 0 ? `${left} days left` : `${-left} days overdue`}`}
                      {sprintShown.goal && ` · Goal: ${sprintShown.goal}`}
                    </span>
                  ) : (
                    !activeSprint &&
                    sprints.length > 0 && <span className="muted">No active sprint. Start one from the Backlog tab.</span>
                  )}
                </div>
                {canEdit && (
                  <QuickCreate
                    members={members}
                    defaults={sprintShown && sprintShown.status !== 'completed' ? { sprint: sprintShown._id } : {}}
                    onCreate={addTask}
                  />
                )}
                <div className="toolbar">
                  <input
                    className="search"
                    type="search"
                    placeholder='Search or ask: "my overdue bugs", "blocked", "#auth"'
                    value={filters.search}
                    onChange={setFilter('search')}
                  />
                  <select className="filter" value={filters.assignee} onChange={setFilter('assignee')} aria-label="Assignee">
                    <option value="">All assignees</option>
                    <option value="unassigned">Unassigned</option>
                    {members.map(({ user }) => (
                      <option key={user._id} value={user._id}>{user.name}</option>
                    ))}
                  </select>
                  <select className="filter" value={filters.type} onChange={setFilter('type')} aria-label="Type">
                    <option value="">All types</option>
                    {Object.entries(ISSUE_TYPES)
                      .filter(([k]) => k !== 'epic')
                      .map(([value, { label }]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                  </select>
                  <select className="filter" value={filters.epic} onChange={setFilter('epic')} aria-label="Epic">
                    <option value="">All epics</option>
                    {epics.map((e) => (
                      <option key={e._id} value={e._id}>{e.title}</option>
                    ))}
                  </select>
                  <select className="filter" value={filters.label} onChange={setFilter('label')} aria-label="Label">
                    <option value="">All labels</option>
                    {labelsIn(tasks).map((label) => (
                      <option key={label} value={label}>{label}</option>
                    ))}
                  </select>
                  {smart.chips.length > 0 && (
                    <span className="smart-chips" aria-label="Understood search">
                      {smart.chips.map((c) => (
                        <span key={c} className="chip">{c}</span>
                      ))}
                    </span>
                  )}
                  {filtering && (
                    <button className="btn-subtle" onClick={() => setFilters({ search: '', assignee: '', type: '', epic: '', label: '' })}>
                      Clear filters
                    </button>
                  )}
                  <div className="progress-wrap" title={`${progress}% done`}>
                    <div className="progress">
                      <div className="progress-bar" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="muted">{pluralize(work.length, 'issue')} · {sumPoints(work)} pts · {progress}% done</span>
                  </div>
                </div>
                {loading ? (
                  <p className="muted">Loading...</p>
                ) : (
                  <Board
                    tasks={visible}
                    allTasks={tasks}
                    canEdit={canEdit}
                    onUpdate={guarded(updateTask)}
                    onOpen={openIssue}
                    onCreate={openCreate}
                  />
                )}
              </>
            )}

            {tab === 'myday' && (
              <MyDay
                tasks={tasks}
                userId={user._id}
                byId={byId}
                canEdit={canEdit}
                onUpdate={guarded(updateTask)}
                onOpen={openIssue}
              />
            )}

            {tab === 'backlog' && (
              <BacklogView
                tasks={tasks}
                sprints={sprints}
                canEdit={canEdit}
                sprintApi={sprintApi}
                onMoveIssue={moveIssue}
                onReloadTasks={reload}
                onOpen={openIssue}
                onCreate={setCreating}
              />
            )}

            {tab === 'epics' && (
              <EpicsView tasks={tasks} canEdit={canEdit} onOpen={openIssue} onCreate={openCreate} />
            )}

            {tab === 'reports' && <ReportsView projectId={activeId} sprints={sprints} refreshKey={tasks} />}

            {tab === 'insights' && (
              <InsightsView
                projectId={activeId}
                canEdit={canEdit}
                refreshKey={tasks}
                onReassign={(id, assignee) => updateTask(id, { assignee })}
              />
            )}

            {tab === 'dependencies' && <DependencyGraph projectId={activeId} refreshKey={tasks} />}

            {tab === 'rituals' && <RitualsView projectId={activeId} sprints={sprints} refreshKey={tasks} />}

            {tab === 'team' && (
              <TeamView
                project={active}
                members={members}
                isAdmin={role === 'admin'}
                onChange={setMembers}
                onLeave={() => dropProject(active._id)}
              />
            )}
          </>
        ) : projectsLoaded && projects.length === 0 ? (
          <div className="empty">
            <h2>Create a project to get started</h2>
            <p className="muted">Use the + next to Projects in the sidebar.</p>
          </div>
        ) : (
          <p className="muted">Loading…</p>
        )}
      </main>

      {confirmingDelete && active && (
        <ConfirmDeleteModal
          title={`Delete ${active.name}?`}
          actionLabel="Delete project"
          onConfirm={deleteProject}
          onClose={() => setConfirmingDelete(false)}
        >
          <p>
            This permanently deletes <strong>{active.name}</strong> with all of its issues, sprints and comments
            for every team member. This cannot be undone.
          </p>
        </ConfirmDeleteModal>
      )}
      {creating && (
        <TaskForm
          defaults={creating}
          members={members}
          tasks={tasks}
          sprints={sprints}
          onSubmit={addTask}
          onClose={() => setCreating(null)}
        />
      )}
    </div>
  );
};

export default Dashboard;
