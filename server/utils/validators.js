// Input validation helpers shared by controllers.

export const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim().length > 0;

/** Checks that a string looks like an email address. */
export const isValidEmail = (value) =>
  typeof value === 'string' && (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));

/** Usernames are 3-20 letters, digits or underscores. */
export const isValidUsername = (value) =>
  typeof value === 'string' && (/^[a-zA-Z0-9_]{3,20}$/.test(value));

/** Requires 8+ characters with an uppercase letter and a digit. */
export const isStrongPassword = (value) =>
  typeof value === 'string' && (value.length >= 8 && /[A-Z]/.test(value) && /[0-9]/.test(value));

/** Checks for a 24 character hexadecimal MongoDB id. */
export const isValidObjectId = (value) =>
  typeof value === 'string' && (/^[a-f0-9]{24}$/i.test(value));

/** Task priority must be one of the supported levels. */
export const isValidPriority = (value) =>
  typeof value === 'string' && (['low', 'medium', 'high', 'urgent'].includes(value));

/** Task status must be one of the board columns. */
export const isValidStatus = (value) =>
  typeof value === 'string' && (['todo', 'in-progress', 'review', 'done'].includes(value));

/** Accepts #rgb and #rrggbb colors. */
export const isValidHexColor = (value) =>
  typeof value === 'string' && (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value));

/** Accepts YYYY-MM-DD strings that parse to a real date. */
export const isValidDateString = (value) =>
  typeof value === 'string' && (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)));

/** Tags are 2-24 lowercase letters, digits or dashes. */
export const isValidTag = (value) =>
  typeof value === 'string' && (/^[a-z0-9-]{2,24}$/.test(value));

/** Project names are 3-60 characters once trimmed. */
export const isValidProjectName = (value) =>
  typeof value === 'string' && (value.trim().length >= 3 && value.trim().length <= 60);

/** Task titles are 1-120 characters once trimmed. */
export const isValidTaskTitle = (value) =>
  typeof value === 'string' && (value.trim().length >= 1 && value.trim().length <= 120);

/** Page numbers are positive integers. */
export const isValidPageNumber = (value) =>
  typeof value === 'string' && (/^[1-9]\d{0,5}$/.test(value));

/** Page size is an integer between 1 and 100. */
export const isValidPageSize = (value) =>
  typeof value === 'string' && (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 100);

/** Slugs are lowercase words separated by single dashes. */
export const isValidSlug = (value) =>
  typeof value === 'string' && (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value));

/** Accepts http and https URLs. */
export const isValidUrl = (value) =>
  typeof value === 'string' && (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value));

/** Role must be one of the supported user roles. */
export const isValidRole = (value) =>
  typeof value === 'string' && (['admin', 'member', 'viewer'].includes(value));

/** Only whitelisted fields can be used for sorting. */
export const isValidSortField = (value) =>
  typeof value === 'string' && (['createdAt', 'dueDate', 'priority', 'title'].includes(value));

/** Sort order is either asc or desc. */
export const isValidSortOrder = (value) =>
  typeof value === 'string' && (['asc', 'desc'].includes(value));

/** Checks the Area/Location time zone format. */
export const isValidTimeZone = (value) =>
  typeof value === 'string' && (/^[A-Za-z_]+\/[A-Za-z_]+$/.test(value));

/** Accepts 7-15 digits with an optional leading plus. */
export const isValidPhone = (value) =>
  typeof value === 'string' && (/^\+?[0-9]{7,15}$/.test(value));

/** Issue type must be one of the supported Jira-style types. */
export const isValidIssueType = (value) =>
  typeof value === 'string' && (['epic', 'story', 'task', 'bug', 'subtask'].includes(value));

/** Project keys are 2-10 uppercase letters or digits, starting with a letter. */
export const isValidProjectKey = (value) =>
  typeof value === 'string' && (/^[A-Z][A-Z0-9]{1,9}$/.test(value));
