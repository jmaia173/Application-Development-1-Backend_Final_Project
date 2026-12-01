# Sports League Management API

A REST API for managing recreational sports leagues, built with Node.js, Express, Sequelize, and SQLite. Inspired by the disorganized nature of recreational soccer leagues — schedules lost in group chats, rosters never updated, standings tracked manually — this API provides a structured backend system for managing teams, players, and games securely.

It is the backend for the **Pitchboard** frontend: https://github.com/jmaia173/pitchboard-league-tracker (live at https://pitchboard-league-tracker.vercel.app).

## Live Deployment

**Base URL:** https://sports-league-api.onrender.com

> Hosted on Render's free tier, so the first request after a period of inactivity can take about 30 seconds to respond.

## Technologies Used

- Node.js / Express.js
- Sequelize ORM
- SQLite3
- bcryptjs (password hashing)
- JSON Web Tokens (JWT)
- cors
- Jest + Supertest (testing)
- Nodemon (development)
- dotenv

## Getting Started

### Prerequisites
- Node.js v20+
- npm

### Installation

1. Clone the repository:
```bash
git clone https://github.com/jmaia173/Application-Development-1-Backend_Final_Project.git
cd Application-Development-1-Backend_Final_Project
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```
PORT=3000
JWT_SECRET=your_secret_key_here
```

4. Set up the database:
```bash
npm run setup
```

5. Seed the database with sample data:
```bash
npm run seed
```

6. Start the development server:
```bash
npm run dev
```

The API will be running at `http://localhost:3000`.

## Running Tests

```bash
npm test
```

Tests use an in-memory SQLite database and do not affect development data. Currently 62 tests passing across auth, users, teams, players, games, and game reports.

---

## User Roles & Permissions

| Role | Description | Permissions |
|------|-------------|-------------|
| **admin** | League organizer | Full access to all endpoints, including approving or rejecting game reports |
| **coach** | Team coach | Read all, manage own team and players, submit game result reports |
| **fan** | Default role | Read-only access to teams, players, and games |

Anyone can read teams, players, and games without logging in. Writes (POST, PUT, DELETE) require a token and the right role.

---

## Security

- **Passwords** are hashed with bcrypt before storage and never returned in responses.
- **JWTs** are signed with `JWT_SECRET` and expire after 24 hours.
- **Registration cannot create admins.** `/auth/register` only accepts the roles `fan` (default) and `coach`; any other role, including `admin`, is rejected with 400. Admin accounts are created by an existing admin through `POST /users` or by the seed script.
- **Game results are moderated.** Coaches cannot edit games directly. They submit a report that an admin must approve before the game's scores change.
- **Input validation** on games (valid `YYYY-MM-DD` date, different home and away teams, whole-number scores of 0 or more) and on reports (see below).
- **CORS** allows `http://localhost:5173` and this project's own Vercel URLs only (`pitchboard-league-tracker*.vercel.app`). Other origins are blocked.
- **CSRF defense:** auth uses an `Authorization: Bearer` header, so classic CSRF does not apply. As defense in depth, every non-GET request must send `X-Requested-With: pitchboard`, otherwise the API returns `403 {"error":"Missing or invalid CSRF header"}`. A custom header forces a CORS preflight that only allowed origins pass. When testing with curl, add `-H 'X-Requested-With: pitchboard'` to POST, PUT, and DELETE requests.

---

## Authentication Guide

### Register
**POST** `/auth/register`
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "coach"
}
```
`role` is optional and must be `fan` or `coach` (default `fan`).

### Login
**POST** `/auth/login`
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```
Returns a JWT token and the user. Include the token in all protected requests:
```
Authorization: Bearer <your_token_here>
```

### Logout
**POST** `/auth/logout` *(requires token)*

Tokens are stateless, so the client is responsible for discarding the token.

---

## API Endpoints

### Auth (Public)

| Method | URL | Description |
|--------|-----|-------------|
| POST | /auth/register | Register a new fan or coach account |
| POST | /auth/login | Login and receive JWT token |
| POST | /auth/logout | Logout (client deletes token) |

---

### Users *(admin only)*

| Method | URL | Description |
|--------|-----|-------------|
| GET | /users | Get all users |
| GET | /users/me | Get current logged in user |
| GET | /users/:id | Get user by ID |
| POST | /users | Create a new user (any role) |
| PUT | /users/:id | Update a user |
| DELETE | /users/:id | Delete a user |

#### POST /users — Request Body
```json
{
  "name": "Joao Maia",
  "email": "joao@league.com",
  "password": "password123",
  "role": "admin"
}
```

---

### Teams

| Method | URL | Auth Required | Description |
|--------|-----|---------------|-------------|
| GET | /teams | Public | Get all teams |
| GET | /teams/:id | Public | Get team by ID |
| GET | /teams/:id/players | Public | Get all players for a team |
| GET | /teams/:id/games | Public | Get all games for a team |
| POST | /teams | Admin only | Create a new team |
| PUT | /teams/:id | Admin or own coach | Update a team |
| DELETE | /teams/:id | Admin only | Delete a team |

#### POST /teams — Request Body
```json
{
  "name": "Ashland FC",
  "sport": "Soccer",
  "homeLocation": "Ashland Sports Park",
  "coachId": 2
}
```

---

### Players

| Method | URL | Auth Required | Description |
|--------|-----|---------------|-------------|
| GET | /players | Public | Get all players |
| GET | /players/:id | Public | Get player by ID |
| GET | /players/search | Public | Search/filter players |
| POST | /players | Admin or coach | Create a new player |
| PUT | /players/:id | Admin or own coach | Update a player |
| DELETE | /players/:id | Admin or own coach | Delete a player |

#### Search Parameters
- `/players/search?position=Forward` — filter by position
- `/players/search?teamId=1` — filter by team
- `/players/search?name=Pedro` — search by name

#### POST /players — Request Body
```json
{
  "name": "Pedro Alves",
  "position": "Forward",
  "jerseyNumber": 9,
  "goals": 0,
  "assists": 0,
  "teamId": 1
}
```

---

### Games

| Method | URL | Auth Required | Description |
|--------|-----|---------------|-------------|
| GET | /games | Public | Get all games |
| GET | /games/:id | Public | Get game by ID |
| GET | /games/upcoming | Public | Get upcoming games |
| GET | /games/results | Public | Get past game results |
| POST | /games | Admin only | Create a new game |
| PUT | /games/:id | Admin only | Update a game |
| DELETE | /games/:id | Admin only | Delete a game |

#### POST /games — Request Body
```json
{
  "date": "2026-05-01",
  "location": "Ashland Sports Park",
  "homeScore": 0,
  "awayScore": 0,
  "homeTeamId": 1,
  "awayTeamId": 2
}
```

---

### Game Reports *(authenticated)*

Coaches report results; admins decide. A report starts as `pending`. **Approving** it updates the game's scores in one database transaction; **rejecting** it leaves the game unchanged. A report can only be reviewed once.

| Method | URL | Auth Required | Description |
|--------|-----|---------------|-------------|
| POST | /reports | Admin or coach | Submit a result report for a game |
| GET | /reports | Admin or coach | Admins see all reports; coaches see only their own. Optional `?status=pending\|approved\|rejected` |
| PUT | /reports/:id/approve | Admin only | Approve a pending report and update the game's scores |
| PUT | /reports/:id/reject | Admin only | Reject a pending report |

#### POST /reports — Request Body
```json
{
  "gameId": 3,
  "homeScore": 2,
  "awayScore": 1,
  "notes": "Winning goal in stoppage time"
}
```

Rules: `gameId` must exist; scores must be whole numbers of 0 or more; `notes` is optional text of up to 500 characters; reports for games dated in the future are rejected. Reviewing an already-reviewed report returns 409.

---

## Error Handling

Most errors return JSON in this format:

```json
{
  "error": "Error message here"
}
```

Validation failures add a `details` field explaining what to fix:

```json
{
  "error": "Validation error",
  "details": "Scores must be whole numbers of 0 or more"
}
```

| Status Code | Meaning |
|-------------|---------|
| 200 | Success |
| 201 | Resource created |
| 400 | Validation error / bad request |
| 401 | Unauthorized — missing or invalid token |
| 403 | Forbidden — insufficient permissions |
| 404 | Resource not found |
| 409 | Conflict — e.g. report already reviewed |
| 500 | Internal server error |

---

## Sample Seed Data

The seed script creates:
- 8 users (1 admin, 2 coaches, 5 others)
- 4 teams (Ashland FC, Medford United, Rogue Valley SC, Southern Oregon FC)
- 12 players across all teams
- 8 scheduled games (all dated in the past)

**Admin login:**
- Email: `carlos@league.com`
- Password: `password123`

**Coach login:**
- Email: `marco@league.com`
- Password: `password123`

---

## Known Limitations

- A coach can submit a report for any game, not only games involving their own team. The admin approval step is the safeguard.
- Tokens are stateless, so logout only discards the token on the client; a stolen token stays valid until it expires (24 hours).
- No rate limiting on login attempts.

## Future Improvements

- Restrict coach reports to games involving their own team
- League standings calculation on the server
- Player statistics dashboard
- Match bracket/tournament support
- Email notifications for game schedules
- Refresh token support
