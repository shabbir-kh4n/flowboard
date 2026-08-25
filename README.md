# flowboard

A full-stack task and project management app built with the MERN stack
(MongoDB, Express, React, Node.js).

## Features

- User registration and login with JWT authentication
- Create projects and organize tasks on a board
- Task priorities, statuses, due dates and progress tracking
- REST API with validation and centralized error handling

## Project structure

```
server/   Express API (models, controllers, routes, middleware)
client/   React single page app (Vite)
docs/     API documentation
```

## Getting started

1. Install dependencies: `npm install && npm run install:all`
2. Copy `server/.env.example` to `server/.env` and fill in the values
3. Start both apps: `npm run dev`

The API runs on http://localhost:5000 and the client on http://localhost:5173.

## Scripts

| Command             | Description                        |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Run API and client in watch mode   |
| `npm test`          | Run server and client test suites  |

## Environment variables

| Name         | Description                    |
| ------------ | ------------------------------ |
| `PORT`       | API port (default 5000)        |
| `MONGO_URI`  | MongoDB connection string      |
| `JWT_SECRET` | Secret used to sign tokens     |
| `CLIENT_URL` | Allowed CORS origin            |

## License

MIT
