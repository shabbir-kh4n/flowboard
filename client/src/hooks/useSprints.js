import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

export const useSprints = (projectId) => {
  const [sprints, setSprints] = useState([]);

  const load = useCallback(async () => {
    if (!projectId) return setSprints([]);
    try {
      setSprints(await api.get(`/sprints?project=${projectId}`));
    } catch {
      setSprints([]);
    }
  }, [projectId]);

  useEffect(() => {
    setSprints([]);
    load();
  }, [load]);

  const replace = (sprint) => setSprints((prev) => prev.map((s) => (s._id === sprint._id ? sprint : s)));

  const createSprint = async (data) => {
    const sprint = await api.post('/sprints', { ...data, project: projectId });
    setSprints((prev) => [...prev, sprint]);
    return sprint;
  };

  const updateSprint = async (id, data) => {
    const sprint = await api.put(`/sprints/${id}`, data);
    replace(sprint);
    return sprint;
  };

  const startSprint = async (id, data) => {
    const sprint = await api.post(`/sprints/${id}/start`, data);
    replace(sprint);
    return sprint;
  };

  const completeSprint = async (id, moveTo) => {
    const result = await api.post(`/sprints/${id}/complete`, { moveTo });
    replace(result.sprint);
    return result;
  };

  const removeSprint = async (id) => {
    await api.delete(`/sprints/${id}`);
    setSprints((prev) => prev.filter((s) => s._id !== id));
  };

  return { sprints, createSprint, updateSprint, startSprint, completeSprint, removeSprint, reloadSprints: load };
};
