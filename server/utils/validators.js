// Input validation helpers shared by controllers.

export const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim().length > 0;
