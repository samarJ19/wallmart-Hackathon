# Recommendation service

FastAPI serves the recommendation feed and receives interaction feedback from Express. The service loads the catalog and historical interactions from Express during initialization. The browser uses the Express API for recommendations.

See the [repository setup guide](../README.md) for local configuration and [deployment instructions](DEPLOYMENT.md) for standalone launch commands.

## Local development

Use Python 3.12 and a virtual environment. From `recommend`, run:

```sh
python -m pip install -r app/requirements.txt
python app/main.py
```

The default listener is `http://localhost:8000`. Open `/docs` for the API contract and `/api/health` for initialization status. The catalog must be present in PostgreSQL and accessible through Express before the recommendation engine can initialize.

## Main routes

- `GET /` reports HTTP liveness.
- `GET /api/health` reports initialization and catalog status.
- `GET /api/recommend/{user_id}` returns recommendations for the Prisma user ID.
- `POST /api/feedback` applies an interaction to the in-memory recommendation engine.
- `GET /api/stats` returns process-local recommendation statistics.
