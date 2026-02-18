// Formatting helpers used across the UI.

export const formatDate = (iso) => new Date(iso).toISOString().slice(0, 10);
