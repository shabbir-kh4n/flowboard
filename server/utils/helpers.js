// Small, dependency-free helpers for controllers.

export const pick = (obj, keys) =>
  keys.reduce((acc, key) => (key in obj ? { ...acc, [key]: obj[key] } : acc), {});

export const omit = (obj, keys) =>
  Object.fromEntries(Object.entries(obj).filter(([key]) => !keys.includes(key)));

export const parseBoolean = (value, fallback = false) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return fallback;
};

export const parsePagination = (query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

export const buildSort = (field = 'createdAt', order = 'desc') => ({
  [field]: order === 'asc' ? 1 : -1,
});

export const getPagingMeta = (total, page, limit) => ({
  total,
  page,
  pages: Math.ceil(total / limit),
  hasNext: page * limit < total,
});

export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const sanitizeText = (text) =>
  String(text ?? '').replace(/<[^>]*>/g, '').trim();

export const toArray = (value) => {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
};

export const groupBy = (items, key) =>
  items.reduce((acc, item) => {
    (acc[item[key]] ||= []).push(item);
    return acc;
  }, {});

export const unique = (items) => [...new Set(items)];

/** Derives an issue-key prefix from a project name: "Website Redesign" -> "WR", "Flowboard" -> "FLOW". */
export const makeProjectKey = (name) => {
  const words = String(name ?? '').toUpperCase().match(/[A-Z0-9]+/g) || [];
  const key = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] || '').slice(0, 4);
  return /^[A-Z]/.test(key) && key.length >= 2 ? key.slice(0, 10) : 'PRJ';
};
