import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { randomBytes } from 'node:crypto';
dotenv.config();

const app = express();
import { db } from "./db/knex";

//middleware
app.use(cors());
app.use(express.json());

/*
##################################################
||                                              ||
||              Example endpoints               ||
||                                              ||
##################################################
*/

// Root endpoint - Returns a simple hello world message and default client port
app.get("/", async (_req, res) => {
  res.json({ hello: "world", "client-default-port": 3000 });
});

// GET /examples - Fetches all records from the example_foreign_table
app.get("/examples", async (_req, res) => {
  const docs = await db("example_foreign_table").select("*");
  res.json({ docs });
});

// POST /examples - Creates a new record with auth method and name, returns the created document
app.post("/examples", async (req, res) => {
  const { authMethod, name } = req.body;
  const [doc] = await db("example_foreign_table")
    .insert({
      authMethod,
      name,
    })
    .returning("*");
  res.json({ doc });
});

app.post('/api/links', async (req, res) => {
  const { url, slug, expiresAt, utm } = req.body ?? {};

  let destination: URL;
  try {
    if (typeof url !== 'string') throw new Error('Invalid URL');
    destination = new URL(url.trim());
    if (!['http:', 'https:'].includes(destination.protocol)) {
      throw new Error('Unsupported protocol');
    }
  } catch {
    return void res.status(400).json({ error: 'Enter a valid HTTP or HTTPS URL.' });
  }
  if (utm !== undefined) {
    if (!utm || typeof utm !== 'object' || Array.isArray(utm)) {
      return void res.status(400).json({ error: 'UTM parameters must be an object.' });
    }

    const utmKeys = ['source', 'medium', 'campaign', 'term', 'content'] as const;
    for (const key of utmKeys) {
      const value = utm[key];
      if (value === undefined) continue;
      if (typeof value !== 'string' || value.trim().length > 120) {
        return void res.status(400).json({ error: `Invalid UTM ${key}.` });
      }
      if (value.trim()) {
        destination.searchParams.set(`utm_${key}`, value.trim());
      }
    }
  }

  const hasCustomSlug = slug !== undefined && slug !== '';
  if (hasCustomSlug && (
    typeof slug !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(slug)
  )) {
    return void res.status(400).json({ error: 'Enter a valid slug (1–64 characters).' });
  }

  let expiry: Date | null = null;
  if (expiresAt !== undefined && expiresAt !== null && expiresAt !== '') {
    if (typeof expiresAt !== 'string') {
      return void res.status(400).json({ error: 'Enter a valid expiration date.' });
    }
    expiry = new Date(expiresAt);
    if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now()) {
      return void res.status(400).json({ error: 'Expiration must be in the future.' });
    }
  }

  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const chosenSlug: string = hasCustomSlug ? slug : randomBytes(4).toString('hex');
      const [created] = await db('short_links')
        .insert({
          slug: chosenSlug,
          destination_url: destination.href,
          expires_at: expiry,
        })
        .onConflict('slug').ignore().returning('slug');

      if (created) {
        return void res.status(201).json({ slug: created.slug });
      }
      if (hasCustomSlug) {
        return void res.status(409).json({ error: 'That slug is already taken.' });
      }
    }
    return void res.status(503).json({ error: 'Could not generate a unique slug. Try again.' });
  } catch (error) {
    console.error('Could not create short link:', error);
    return void res.status(500).json({ error: 'Could not save your link.' });
  }
});

type ShortLink = {
  destination_url: string;
  expires_at: Date | string | null;
};

const CACHE_TTL_MS = 60_000;
const CACHE_MAX_ENTRIES = 1_000;
const redirectCache = new Map<string, { link: ShortLink; until: number }>();

app.get('/r/:slug', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const slug = req.params.slug;

  try {
    const cached = redirectCache.get(slug);
    let link: ShortLink | undefined;

    if (cached && cached.until > Date.now()) {
      link = cached.link;
      redirectCache.delete(slug);
      redirectCache.set(slug, cached);
      res.set('X-Cache', 'HIT');
    } else {
      redirectCache.delete(slug);
      link = await db<ShortLink & { slug: string }>('short_links')
        .select('destination_url', 'expires_at')
        .where({ slug })
        .first();
      res.set('X-Cache', 'MISS');
    }

    if (!link) return void res.status(404).send('Short link not found.');

    const now = Date.now();
    const expiry = link.expires_at ? new Date(link.expires_at).getTime() : Infinity;
    if (expiry <= now) {
      redirectCache.delete(slug);
      return void res.status(410).send('This short link has expired.');
    }

    if (!redirectCache.has(slug)) {
      if (redirectCache.size >= CACHE_MAX_ENTRIES) {
        const oldest = redirectCache.keys().next().value;
        if (oldest !== undefined) redirectCache.delete(oldest);
      }
      redirectCache.set(slug, {
        link,
        until: Math.min(now + CACHE_TTL_MS, expiry),
      });
    }

    return void res.redirect(302, link.destination_url);
  } catch (error) {
    console.error('Could not redirect short link:', error);
    return void res.status(500).send('Could not open this short link.');
  }
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`server has started on port ${PORT}`);
});