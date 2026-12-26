# Recommendation service deployment

Use Python 3.12 and install dependencies from `app/requirements.txt`. Run one worker because the recommendation state is held in memory.

## Local stack

See the [repository setup guide](../README.md) for environment templates and Compose. From this directory, the native launch command is:

```sh
python app/main.py
```

This loads `recommend/.env` and uses its `HOST` and `PORT`. For a platform that starts Uvicorn directly, run the following from `recommend` and set the bind options on the command line.

```sh
pip install -r app/requirements.txt
uvicorn --app-dir app main:app --host 0.0.0.0 --port 8000
```

Set `ENVIRONMENT=production` for deployment and point `BACKEND_URL` to the Express service. Match `BACKEND_API_KEY` to Express's `INTERNAL_API_KEY`. Configure Express's `ML_SERVICE_URL` to reach this service. Keep the recommender on a private network in a hosted deployment. Express calls it directly, so no browser origin is needed. If you have an explicit browser integration, set `ALLOWED_ORIGINS` to its comma-separated HTTP(S) origins.

## Docker

Build from `recommend`:

```sh
docker build -t sphere-recommend .
```

The repository Compose file supplies the backend service URL and exposes the recommender on loopback for local checks. If running the image independently, supply the environment variables above and use a network address reachable from inside the container.

## Health and routes

- `GET /` verifies the HTTP process is serving.
- `GET /api/health` reports initialization and catalog state. An initializing response is expected until the backend has a populated catalog.
- `GET /api/stats`, `GET /api/recommend/{user_id}` and `POST /api/feedback` require a ready recommendation engine.
