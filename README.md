# Chirpy API

A RESTful HTTP server built with Node.js, Express, and TypeScript. Chirpy is a social media backend that allows users to post short messages called "chirps", with JWT authentication, refresh tokens, and a membership program called Chirpy Red.

## Tech Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express 5
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: JWT (access tokens) + refresh tokens
- **Password Hashing**: Argon2

---

## Setup & Installation

1. Clone the repository and install dependencies:

```bash
npm install
```

2. Create a `.env` file in the root of the project:

```env
DB_URL="postgres://postgres:postgres@localhost:5432/chirpy?sslmode=disable"
PLATFORM="dev"
SECRET="your-jwt-secret-here"
POLKA_KEY="your-polka-api-key-here"
```

> Generate a secure JWT secret with: `openssl rand -base64 64`

3. Run database migrations:

```bash
npx drizzle-kit migrate
```

4. Start the server:

```bash
npm run dev
```

Server runs at `http://localhost:8080`.

---

## API Reference

### Health
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/healthz` | Check server status |

### Users
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/users` | No | Create a new user |
| `PUT` | `/api/users` | Access token | Update email and password |

### Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/login` | No | Login, returns access + refresh token |
| `POST` | `/api/refresh` | Refresh token | Get a new access token |
| `POST` | `/api/revoke` | Refresh token | Revoke a refresh token (logout) |

### Chirps
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/chirps` | No | Get all chirps. Optional query params: `authorId`, `sort` (`asc`/`desc`) |
| `GET` | `/api/chirps/:chirpId` | No | Get a single chirp |
| `POST` | `/api/chirps` | Access token | Create a chirp (max 140 chars) |
| `DELETE` | `/api/chirps/:chirpId` | Access token | Delete your own chirp |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/admin/metrics` | View file server hit count |
| `POST` | `/admin/reset` | Reset hits and delete all users (dev only) |

### Webhooks
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/polka/webhooks` | API key | Handle Polka payment events |

---


