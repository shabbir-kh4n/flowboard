// Formatting helpers used across the UI.

export const formatDate = (iso) => new Date(iso).toISOString().slice(0, 10);

export const capitalize = (text) =>
  (text ? text[0].toUpperCase() + text.slice(1) : '');
