import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useTasks } from '../hooks/useTasks.js';
import { useSprints } from '../hooks/useSprints.js';
import IssueView from '../components/IssueView.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { canEditRole } from '../utils/issue.js';

// /projects/:projectId/browse/:key  - one issue on its own page, like Jira's /browse/KEY-123.
const IssuePage = () => {
  const { projectId, key } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [comments, setComments] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [creating, setCreating] = useState(null);
  const [loadError, setLoadError] = useState('');
  const { tasks, loading, error, addTask, updateTask, removeTask } = useTasks(projectId);
  const { sprints } = useSprints(projectId);
  const task = tasks.find((t) => t.key === key);

  useEffect(() => {
    setProject(null);
    setLoadError('');
    api.get(`/projects/${projectId}`).then(setProject).catch((e) => setLoadError(e.message));
    api.get(`/projects/${projectId}/members`).then(setMembers).catch(() => {});
  }, [projectId]);

  useEffect(() => {
    setComments([]);
    setDecisions([]);
    if (task?._id) {
      api
        .get(`/tasks/${task._id}`)
        .then((full) => {
          setComments(full.comments || []);
          setDecisions(full.decisions || []);
        })
        .catch(() => {});
    }
  }, [task?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  // The audit trail changes whenever the issue does, so reload it with the issue.
  useEffect(() => {
    if (task?._id) api.get(`/tasks/${task._id}/activity`).then(setActivity).catch(() => {});
    else setActivity([]);
  }, [task?._id, task?.updatedAt, comments.length, decisions.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError || error) {
    return (
      <main className="issue-page">
        <p className="error">{loadError || error}</p>
        <Link to="/">Back to projects</Link>
      </main>
    );
  }
  if (!project || loading) return <p className="issue-page muted">Loading…</p>;
  if (!task) {
    return (
      <main className="issue-page empty">
        <h2>Issue not found</h2>
        <p className="muted">{key} does not exist in {project.name}, or you do not have access to it.</p>
        <Link to={`/projects/${project._id}`}>Back to {project.name}</Link>
      </main>
    );
  }

  return (
    <>
      <IssueView
        project={project}
        task={task}
        tasks={tasks}
        members={members}
        sprints={sprints}
        comments={comments}
        decisions={decisions}
        activity={activity}
        onAddDecision={async (text, why) => setDecisions(await api.post(`/tasks/${task._id}/decisions`, { text, why }))}
        onDeleteDecision={async (id) => setDecisions(await api.delete(`/tasks/${task._id}/decisions/${id}`))}
        canEdit={canEditRole(project.myRole)}
        onUpdate={updateTask}
        onRemove={async (id) => {
          await removeTask(id);
          navigate(`/projects/${project._id}`);
        }}
        onCreate={setCreating}
        onAddComment={async (body) => setComments(await api.post(`/tasks/${task._id}/comments`, { body }))}
        onDeleteComment={async (id) => setComments(await api.delete(`/tasks/${task._id}/comments/${id}`))}
      />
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
    </>
  );
};

export default IssuePage;
