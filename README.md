# WallMart Sphere

WallMart Sphere is a shopping demo with a React storefront, an Express API, a FastAPI recommender, and group shopping over Socket.io. PostgreSQL stores the catalog, carts, activity, and chat history.

## Local setup

Use Node.js 22, Python 3.12, and Docker Compose v2. The Compose setup was checked with v2.27. For the fully containerized setup, Docker supplies Node.js and Python.

From the repository root, copy each template only if its destination does not exist. Keep any existing environment files and review the settings below.

```powershell
foreach ($service in 'backend', 'frontend', 'recommend') {
  if (!(Test-Path "$service/.env")) {
    Copy-Item "$service/.env.example" "$service/.env"
  }
}
```

- In `backend/.env`, set `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from the same Clerk development application. Put its publishable key in `frontend/.env` as `VITE_CLERK_PUBLISHABLE_KEY`.
- Use `http://localhost:5173` in the browser. This matches Express CORS and the default Clerk authorized origin. If you use another origin, set `FRONTEND_URL` accordingly and update any explicit `CLERK_AUTHORIZED_PARTY` override. The frontend uses `VITE_BACKEND_URL` for both REST and sockets.
- Set an `INTERNAL_API_KEY` in `backend/.env` and copy the same value to `BACKEND_API_KEY` in `recommend/.env`. Keep both files local. You can generate a value with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

### Run with Docker

```powershell
docker compose up --build --wait
```

Compose uses the `db`, `backend`, and `recommend` service names for internal traffic. It points Express at the local Compose database even if your host `backend/.env` points elsewhere. Published ports bind to loopback. The database uses development-only credentials and a named volume.

To start the optional Redis process, run `docker compose --profile redis up -d --wait`. This profile provisions Redis for the real-time phase. The API still uses Socket.io's in-process adapter.

### Run the apps on your machine

Start only the database with `docker compose up -d --wait db`, or use an existing PostgreSQL instance you intend to use for local development. Check `DATABASE_URL` in `backend/.env` before starting Express. The template points at the Compose database through localhost.

Open three terminals. Run the following from the repository root, one block per terminal.

```powershell
Set-Location backend
npm.cmd ci
npm.cmd run dev
```

```powershell
Set-Location recommend
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r app/requirements.txt
.venv\Scripts\python.exe app/main.py
```

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

On macOS or Linux, use `npm`, `python3.12 -m venv .venv`, and `.venv/bin/python`.

## Verify startup

```powershell
curl.exe -i http://localhost:3000/health
curl.exe -i http://localhost:3000/ready
curl.exe -i http://localhost:8000/
curl.exe -i http://localhost:8000/api/health
```

Open the storefront at `http://localhost:5173`. Express `/health` checks that the process can answer requests. `/ready` checks that it can query PostgreSQL and returns HTTP 503 if the database is unavailable. Python `/` checks its HTTP process and `/api/health` reports whether the catalog has been loaded.

A new Compose volume starts with an empty database. Apply the schema and seed the catalog in the database phase before expecting product routes and recommendations to work. Compose does not mutate the schema at startup.

## Contributors

- Samar Joshi
- Shravika Jain
- Jainam Singhai
- Keshav Porwal
