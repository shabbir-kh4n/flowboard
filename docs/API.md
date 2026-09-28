# API reference

Base URL: `http://localhost:5000/api`

All endpoints except registration and login require an
`Authorization: Bearer <token>` header.

## GET /health

Liveness probe.

- **Auth:** none

## POST /auth/register

Create a new account and receive a JWT.

- **Auth:** none

Request body:

```json
{ "name": "Ada", "email": "ada@example.com", "password": "Passw0rdX" }
```

## POST /auth/login

Log in with email and password.

- **Auth:** none

Request body:

```json
{ "email": "ada@example.com", "password": "Passw0rdX" }
```

## GET /auth/me

Return the authenticated user.

- **Auth:** required

## GET /projects

List projects the user owns or belongs to.

- **Auth:** required

## POST /projects

Create a project.

- **Auth:** required

Request body:

```json
{ "name": "Website redesign", "description": "Q4 launch", "color": "#3b82f6" }
```

## GET /projects/:id

Fetch a single project.

- **Auth:** required

## PUT /projects/:id

Update a project (owner only).

- **Auth:** required

Request body:

```json
{ "name": "New name" }
```

## DELETE /projects/:id

Delete a project and its tasks (owner only).

- **Auth:** required

## GET /tasks?project=:id

List tasks in a project. Optional `status` filter.

- **Auth:** required

## POST /tasks

Create a task in a project.

- **Auth:** required

Request body:

```json
{ "title": "Write copy", "project": "<projectId>", "priority": "high" }
```

## PUT /tasks/:id

Update task fields such as status or priority.

- **Auth:** required

Request body:

```json
{ "status": "in-progress" }
```

## DELETE /tasks/:id

Delete a task.

- **Auth:** required
