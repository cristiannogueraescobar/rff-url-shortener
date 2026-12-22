import { Router } from 'express';
import type { LinkService } from './service';
import type { AnalyticsBuffer } from './analytics';
import type { StatsService } from './stats';
import { HttpError } from './validation';

export function createLinkRouter(
  service: LinkService,
  analytics: AnalyticsBuffer,
  stats: StatsService,
) {
  const router = Router();

  router.post('/api/links', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      res.status(201).json(await service.create(req.body));
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      console.error('Create link failed:', error);
      res.status(500).json({ error: 'Could not save your link.' });
    }
  });

  router.get('/api/links/:slug/stats', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const token = req.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1] ?? '';
      res.json(await stats.get(req.params.slug, token));
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      console.error('Stats failed:', error);
      res.status(500).json({ error: 'Could not load analytics.' });
    }
  });

  router.get('/r/:slug', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const result = await service.resolve(req.params.slug);
      res.set('X-Cache', result.cache);

      if (result.status === 404) {
        res.status(404).send('Short link not found.');
        return;
      }
      if (result.status === 410) {
        res.status(410).send('This short link has expired.');
        return;
      }

      if (req.method === 'GET') analytics.record(req.params.slug);
      res.redirect(302, result.destination);
    } catch (error) {
      console.error('Redirect failed:', error);
      res.status(500).send('Could not open this short link.');
    }
  });

  return router;
}