import dotenv from 'dotenv';
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import { db } from './db/knex';
import { insertLink, findLink, addClicks, getClickStats } from './links/repository';
import { LinkService } from './links/service';
import { AnalyticsBuffer } from './links/analytics';
import { StatsService } from './links/stats';
import { createLinkRouter } from './links/routes';

dotenv.config();

const app = express();
app.disable('x-powered-by');
const allowedOrigins = (process.env.FRONTEND_ORIGINS ||
  'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map(origin => origin.trim());

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '16kb' }));

const links = new LinkService(insertLink, findLink);
const analytics = new AnalyticsBuffer(addClicks);
const stats = new StatsService(findLink, getClickStats);

const timer = setInterval(() => {
  analytics.flush().catch(error => console.error('Analytics flush failed:', error));
}, 1000);
timer.unref();

app.get('/', (_req, res) => {
  res.json({ service: 'URL Shortener', status: 'ok' });
});

app.use(createLinkRouter(links, analytics, stats));

const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON body.' });
    return;
  }
  if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body is too large.' });
    return;
  }
  console.error('Unexpected error:', error);
  res.status(500).json({ error: 'Something went wrong.' });
};
app.use(errors);

const PORT = process.env.PORT || 8000;
const server = app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  clearInterval(timer);

  server.close(async () => {
    try {
      await analytics.flush();
      await analytics.flush();
    } catch (error) {
     console.error('Could not flush analytics before shutdown:', error);
      process.exitCode = 1;
    } finally {
      await db.destroy();
    }
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);