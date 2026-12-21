# URL Shortener

A small React, Express and PostgreSQL app for turning long HTTP or HTTPS URLs into short links. Built for the [Reward Flight Finder take-home](https://github.com/Reward-Flight-Finder/takehome).

## Run it locally

With Docker running, open a terminal in the repository root and copy the example environment file:

- Windows (PowerShell): `Copy-Item .env.example .env`
- macOS or Linux: `cp .env.example .env`

Then run:

```sh
docker compose up --build
```

Open [localhost:3000](http://localhost:3000). The API runs on port 8000 and Compose applies the database migrations on startup. The example environment file is for local development; the real `.env` stays out of Git.

## Try it

1. Paste `https://example.com/?ref=demo` and click **Shorten URL**. Leave the slug blank to get an eight-character code, or enter your own.
2. Copy the short link and open it. To try expiration, create another link that expires a minute or two from now, open it once, and try it again after the deadline.
3. For campaign tracking, open **Campaign tracking (optional)** and enter `newsletter` as Source and `launch` as Campaign. The destination keeps `ref=demo` and adds `utm_source=newsletter` and `utm_campaign=launch`.

## How it works

`POST /api/links` takes `url` and optionally `slug`, `expiresAt` (an ISO timestamp), and `utm` (for example, `{"source":"newsletter","campaign":"launch"}`). It returns `201` with the slug. Invalid input returns `400`; an occupied custom slug returns `409`. PostgreSQL enforces slug uniqueness using the primary key.

`GET /r/:slug` returns a `302` redirect, `404` if the slug doesn't exist, or `410` if the link has expired. On a cache miss the API looks up the slug in PostgreSQL. Repeated requests can use an in-memory cache capped at 1,000 entries. Each entry lasts at most 60 seconds and never outlives the link itself. The cache is per process; I'd use a shared cache if the app needed multiple instances.

## What I checked

I started the app with Docker Compose against a fresh database, then created and opened links from the browser. I checked copying, custom and generated slugs, invalid URLs, duplicate slugs, expiration, and UTM parameters. I also made two requests to the same short link and checked that `X-Cache` changed from `MISS` to `HIT`.

```sh
docker compose exec frontend npm run build
docker compose exec backend npx --no-install tsc --noEmit
```