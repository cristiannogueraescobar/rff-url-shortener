# URL Shortener

A small link management app built with React, TypeScript, Express, Knex and PostgreSQL for the Reward Flight Finder take-home assignment.

## What's new since the first submission

After receiving feedback, I revisited the project to go beyond the basic brief. I separated the backend into smaller modules, introduced automated tests and added private click analytics. The frontend is now a workspace where users can create, copy and manage their own short links.

## Run locally

With Docker running, copy the example environment file from the repository root:

Windows (PowerShell):

    Copy-Item .env.example .env

macOS or Linux:

    cp .env.example .env

Then run:

    docker compose up --build

Open http://localhost:3000. The backend runs on port 8000, and the database migrations are applied automatically on startup.

## Features

- Eight-character generated slugs and optional custom slugs.
- Optional link expiration and all five standard UTM parameters.
- Copy to clipboard, browser-local link history and expiration status.
- Private analytics with total redirects and a seven-day chart.
- Bounded in-memory redirect cache and batched click counting.

## How the backend is organised

- validation.ts: validates inputs and merges UTM parameters.
- repository.ts: handles database queries and atomic counter updates.
- cache.ts: implements a bounded LRU cache for redirects.
- service.ts: creates links and resolves destinations.
- analytics.ts: batches click events before writing them to PostgreSQL.
- stats.ts: authorises access to analytics and prepares daily counts.
- routes.ts: maps HTTP requests to the services.
- rest-api.ts: starts the application and connects the modules.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | /api/links | Create a short link and return its management key |
| GET | /r/:slug | Redirect to the destination |
| GET | /api/links/:slug/stats | Return private analytics with a Bearer management key |

Input validation returns 400, an occupied slug returns 409, unknown links return 404, and expired links return 410. Redirects use 302 rather than a permanent redirect so expiry can be respected.

## Design decisions

I use the slug as a database primary key to enforce uniqueness. The cache holds up to 1,000 entries for at most 60 seconds and never beyond the link's expiry. The tests demonstrate that 1,000 consecutive redirects need only one destination lookup.

I chose to aggregate clicks by link and UTC day and flush them in batches once per second. That avoids a database write for every redirect and does not store visitor IP addresses or user-agent profiles. These counts are eventually consistent and can include automated requests.

Analytics are protected by a random management key. Only its SHA-256 hash is stored in the database. The user's key stays in local browser storage, so this is not a shared account system. Clearing that storage loses analytics access for those links.

The cache and analytics buffer live in the server process. A forced shutdown may lose unflushed clicks; for production I would consider a durable queue and shared cache, monitoring, rate limits and authenticated accounts rather than claim this prototype solves every scaling problem.

## Verification

With the Docker environment running:

    docker compose exec backend npm run typecheck
    docker compose exec backend npm test
    docker compose exec frontend npm run build
    docker compose exec frontend npm run lint

The 24 automated tests cover validation, slug collisions, cache behaviour, expiration, analytics batching, retry behaviour, private access and an HTTP integration test using PostgreSQL. The integration test creates and removes only its own test link.

I also checked the new interface in the browser, including copying links, retaining history after refresh, seeing actual clicks in the chart and starting the app against a new database volume. I updated the inherited dependency lockfiles and both Docker builds reported zero known npm audit vulnerabilities at the time of testing.

A GitHub Actions workflow runs the build and tests on pushes and pull requests.