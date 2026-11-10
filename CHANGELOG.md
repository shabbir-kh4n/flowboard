# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

## [0.7.0] - 2026-11-10

- Implement isValidUrl with basic tests
- Introduce toArray
- Normalize email before login lookup
- Add isValidRole helper
- Add isValidSortField helper
- Implement groupBy with basic tests
- Add isValidSortOrder and unit tests
- Introduce unique

## [0.6.0] - 2026-10-09

- Implement isValidPageNumber
- Validate name and color when creating a project
- Clear stale error before registering
- Implement isValidPageSize
- Add isOverdue utility
- Validate title and priority on task creation
- Sanitize user name on registration
- Show task count and completion progress
- Add isValidSlug utility
- Highlight overdue tasks
- Add daysUntil utility

## [0.5.0] - 2026-08-26

- Introduce isValidTag
- Add sorting and optional pagination to the task list
- Add escapeRegex helper with tests
- Handle failed project fetch
- Add isValidProjectName helper
- Add user avatar initials to the navbar
- Validate due date format
- Implement clamp with basic tests
- Create percent function
- Create isValidTaskTitle function
- Implement sanitizeText with basic tests
- Add title search to the task list

## [0.4.0] - 2026-08-10

- Introduce isValidHexColor
- Add initials and unit tests
- Add parsePagination helper with tests
- Create isValidDateString function
- Show readable status names in the status select
- Implement slugify
- Add compound index on task project and status
- Create buildSort function
- Return 400 for malformed ids
- Add formatDuration helper with tests
- Reject malformed project id and unknown status filter

## [0.3.0] - 2026-06-23

- Clear stale error before logging in
- Validate email and password on register
- Introduce formatPriority
- Add isValidPriority helper with tests
- Create omit function
- Show formatted priority labels in the task list
- Add formatStatus utility
- Add parseBoolean utility
- Create isValidStatus function

## [0.2.0] - 2026-05-22

- Add isValidEmail helper with tests
- Implement capitalize with basic tests
- Implement isValidUsername with basic tests
- Add isStrongPassword utility
- Implement truncate
- Trim task title before submitting
- Implement pick with basic tests
- Drop stored token on 401 responses
- Truncate long project descriptions on cards
- Add pluralize utility
- Clearer empty state message
- Add isValidObjectId helper
