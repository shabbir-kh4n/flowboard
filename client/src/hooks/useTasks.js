import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

export const useTasks = (projectId) => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!projectId) {
      setTasks([]);
      return;
    }
    setLoading(true);
    try {
      setTasks(await api.get(`/tasks?project=${projectId}`));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const addTask = async (data) => {
    const task = await api.post('/tasks', { ...data, project: projectId });
    setTasks((prev) => [task, ...prev]);
    return task;
  };

  const updateTask = async (id, changes) => {
    // Status changes (drag and drop) are applied optimistically; everything else waits for the server.
    const optimistic = Object.keys(changes).every((k) => k === 'status');
    let previous;
    if (optimistic) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t._id !== id) return t;
          previous = t;
          return { ...t, ...changes };
        })
      );
    }
    try {
      const updated = await api.put(`/tasks/${id}`, changes);
      setTasks((prev) => prev.map((t) => (t._id === id ? updated : t)));
      return updated;
    } catch (err) {
      if (previous) setTasks((prev) => prev.map((t) => (t._id === id ? previous : t)));
      throw err;
    }
  };

  // Deleting an epic detaches its children and deleting a parent removes sub-tasks, so reload.
  const removeTask = async (id) => {
    await api.delete(`/tasks/${id}`);
    await load();
  };

  return { tasks, loading, error, addTask, updateTask, removeTask, reload: load };
};
