import React, { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useTasks } from '../hooks/useTasks.js';
import ProjectCard from '../components/ProjectCard.jsx';
import TaskForm from '../components/TaskForm.jsx';
import TaskList from '../components/TaskList.jsx';
import { clamp, percent, pluralize } from '../utils/format.js';

const Dashboard = () => {
  const [projects, setProjects] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [name, setName] = useState('');
  const { tasks, loading, error, addTask, updateTask, removeTask } = useTasks(activeId);
  const done = tasks.filter((t) => t.status === 'done').length;
  const progress = clamp(percent(done, tasks.length), 0, 100);

  useEffect(() => {
    api.get('/projects').then((data) => {
      setProjects(data);
      if (data.length) setActiveId(data[0]._id);
    }).catch(() => setProjects([]));
  }, []);

  const createProject = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const project = await api.post('/projects', { name });
    setProjects((prev) => [project, ...prev]);
    setActiveId(project._id);
    setName('');
  };

  return (
    <main className="page dashboard">
      <aside>
        <form onSubmit={createProject}>
          <input placeholder="New project" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit">Create</button>
        </form>
        {projects.map((p) => (
          <ProjectCard key={p._id} project={p} active={p._id === activeId} onSelect={setActiveId} />
        ))}
      </aside>
      <section>
        {activeId ? (
          <>
            <TaskForm onSubmit={addTask} />
            <p className="summary">
              {pluralize(tasks.length, 'task')} - {progress}% done
            </p>
            <div className="progress">
              <div className="progress-bar" style={{ width: `${progress}%` }} />
            </div>
            {error && <p className="error">{error}</p>}
            {loading ? <p>Loading...</p> : <TaskList tasks={tasks} onUpdate={updateTask} onRemove={removeTask} />}
          </>
        ) : (
          <p>Create a project to get started.</p>
        )}
      </section>
    </main>
  );
};

export default Dashboard;
