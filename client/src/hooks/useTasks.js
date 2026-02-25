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
  };

  const updateTask = async (id, changes) => {
    const updated = await api.put(`/tasks/${id}`, changes);
    setTasks((prev) => prev.map((t) => (t._id === id ? updated : t)));
  };

  const removeTask = async (id) => {
    await api.delete(`/tasks/${id}`);
    setTasks((prev) => prev.filter((t) => t._id !== id));
  };

  return { tasks, loading, error, addTask, updateTask, removeTask };
};
