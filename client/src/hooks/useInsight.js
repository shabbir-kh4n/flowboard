import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

// Loads one insight endpoint and reloads when `deps` change. `path` is null to skip loading.
export const useInsight = (path, deps = []) => {
  const [state, setState] = useState({ data: null, error: '', loading: Boolean(path) });
  useEffect(() => {
    if (!path) return undefined;
    let cancelled = false;
    setState((s) => ({ ...s, loading: true }));
    api
      .get(path)
      .then((data) => !cancelled && setState({ data, error: '', loading: false }))
      .catch((e) => !cancelled && setState({ data: null, error: e.message, loading: false }));
    return () => {
      cancelled = true;
    };
  }, [path, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
};
