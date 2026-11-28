# flowboard

A full-stack project tracker built with the MERN stack (MongoDB, Express, React, Node.js).
It covers the everyday Jira workflow and adds delivery-intelligence features Jira only offers through paid add-ons.

## Inspiration

Flowboard started as a learning project modelled on **Atlassian Jira**: the issue hierarchy (epic, story, task, bug,
sub-task), keys such as `PROJ-12`, the board, backlog and sprints, and the full-page issue view. Jira is the benchmark
most teams already know, so matching its everyday workflow made the app familiar from the first click.

The second source of inspiration was what people dislike about Jira. Reviews on G2, Atlassian's own community forum and
developer forums keep returning to the same points: it is complex and slow to learn, cross-team dependencies and
blockers are hard to track, permissions are confusing, search and filters are awkward, and useful delivery analytics
(forecasting, flow metrics) are only available through paid Marketplace add-ons such as Monte Carlo forecasting and
ActionableAgile-style flow charts. The agile-metrics community (Kanban flow metrics and probabilistic forecasting,
as taught by Scrum.org and others) provided the ideas for the delivery-intelligence side.

## The gap Flowboard covers

Most trackers record what the team *did*. Few of them tell the team what is *about to go wrong* or *when it will
actually finish* without extra tools, configuration or a data analyst. Flowboard fills that gap:

- **Answers instead of charts.** "When will this ship?" and "Is this sprint in trouble?" are answered directly, in
  plain language, from the team's own history, with no estimates or setup required.
- **Dependencies are first class.** Blockers are visible on the board, on the issue and in a graph with a critical
  path, instead of being hidden in comments.
- **Less ceremony.** Create issues with one sentence, search the board by asking for what you want, and switch to
  a Simple view or My Day if the full tool is more than you need.
- **Memory.** Every change is recorded, the board can be replayed on any past day, and decisions are logged with
  their reasons so the "why" does not get lost.
- **Built in, not bolted on.** Forecasts, flow metrics, health and stand-up/retro summaries ship in the box and share
  one data model, rather than being separate paid add-ons.

## What is unique

| Idea | What makes it different |
| --- | --- |
| Delivery forecast | Monte Carlo simulation on real weekly throughput gives 50/85/95% dates per epic, with no story-point estimates needed. Normally a paid add-on. |
| Sprint health score | One 0-100 number with named reasons (pace, scope creep, stuck, blocked, unassigned), visible on the board. |
| Workload radar with actions | Not just a chart of who is busy: it proposes a specific move and applies it in one click. |
| Dependency graph with critical path | Shows the longest chain still waiting and which single issue holds up the most work. |
| Time machine | Replays the board on any past date from the audit trail. |
| Decision log | A first-class record of what was decided and why, attached to the issue and searchable per project. |
| Plain-language create and search | `bug login fails, high, assign Meera, label auth` creates a filled-in issue; `my overdue bugs` filters the board. Rule based, so it is fast and works offline. |
| Auto stand-up and retro | Drafts written from the actual activity, copyable as text. |
| Simple view and My Day | A calmer mode for casual users, which answers the "too complex" complaint. |

Flowboard is an independent project. It is not affiliated with or endorsed by Atlassian, and it is a smaller tool
than Jira: it has no integrations, notifications or real-time updates yet.

## Features

**Core workflow**

- User registration and login with JWT authentication (with show/hide password)
- Projects with teams (admin / member / viewer roles); labels, reporter and assignee editable by any member who can edit
- Epics, stories, tasks, bugs and sub-tasks with keys like `PROJ-12`, descriptions, comments and story points
- Scrolling Kanban board with drag and drop, distinct status colours and filters (search, assignee, type, epic, label)
- Sprint backlog: create, start and complete sprints, move open issues on completion
- Full-page issue view with a breadcrumb through every parent (epic to story to sub-task)
- Burndown and velocity reports, by story points or issue count
- Project delete behind a type-"confirm" dialog

**Beyond Jira**

| Feature | Where |
| --- | --- |
| Delivery forecast: Monte Carlo on real weekly throughput, 50/85/95% finish dates for the backlog and each epic | Insights |
| Sprint health score (0-100) from pace, scope creep, stuck, blocked and unassigned work, with warnings | Insights, board |
| Dependency links between issues, cycle protection, dependency graph, critical path and "unblock these first" | Dependencies, issue page |
| Workload radar with rebalancing suggestions you can apply in one click | Insights |
| Flow metrics: lead-time percentiles, scatter, cumulative flow, ageing work | Insights |
| My Day focus view and a Simple view that hides the advanced tabs | My Day, tab bar |
| Plain-language quick create (`bug login fails, high, assign Meera, 3 pts, label auth`) and smart search (`my overdue bugs`, `blocked`, `#auth`) | Board |
| Auto-generated stand-up and sprint retro, copyable as text | Rituals |
| Per-issue activity timeline and a Time machine that replays the board on any past day | Issue page, Insights |
| Decision log: record what was decided and why, per issue and project-wide | Issue page, Rituals |

## Project structure

```
server/            Express API (models, controllers, routes, middleware, utils)
server/utils/      Pure logic: reports.js (burndown, velocity), insights.js (forecast, health, flow, ...)
client/            React single page app (Vite)
docs/              API documentation
```

## Getting started

1. Install dependencies: `npm install && npm run install:all`
2. Copy `server/.env.example` to `server/.env` and set `JWT_SECRET`
3. Start both apps: `npm run dev`

**Database:** set `MONGO_URI` to a local MongoDB (for example `mongodb://localhost:27017/flowboard`) or an Atlas
connection string. If you leave `MONGO_URI` empty (non-production only), the API starts a throwaway in-memory
MongoDB so you can try the app with no setup. Data is lost on restart.

The API runs on http://localhost:5000 and the client on http://localhost:5173.

## Scripts

| Command             | Description                        |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Run API and client in watch mode   |
| `npm test`          | Run server (jest) and client (vitest) test suites |
| `cd server && npm test` | Server tests only (uses an in-memory database) |
| `cd client && npm test` | Client tests only                  |
| `cd client && npx vite build` | Production build of the client |

## API overview

All routes are under `/api` and need a JWT except register and login. See `docs/API.md` for details.

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Projects | CRUD, plus `/projects/:id/members` |
| Issues | CRUD at `/tasks`, `/tasks/:id/comments`, `/tasks/:id/decisions`, `/tasks/:id/activity`, `/tasks/decisions?project=` |
| Sprints | CRUD at `/sprints`, plus start and complete |
| Reports | `/reports/burndown?sprint=`, `/reports/velocity?project=` |
| Insights | `/insights/forecast`, `health`, `workload`, `flow`, `graph`, `standup`, `retro`, `timetravel` |

## Environment variables

| Name         | Description                    |
| ------------ | ------------------------------ |
| `PORT`       | API port (default 5000)        |
| `MONGO_URI`  | MongoDB connection string (empty = in-memory dev DB) |
| `JWT_SECRET` | Secret used to sign tokens     |
| `CLIENT_URL` | Allowed CORS origin            |

## License

MIT
