// Input validation helpers shared by controllers.

export const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim().length > 0;

/** Checks that a string looks like an email address. */
export const isValidEmail = (value) =>
  typeof value === 'string' && (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
