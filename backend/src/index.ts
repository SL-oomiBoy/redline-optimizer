import fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import path from 'path';
import fs from 'fs-extra';
import { JobQueue } from './queue/Queue';
import { QueueWorker } from './queue/Worker';
import { registerConverterRoutes } from './routes/converter';

const PORT = 3000;
const HOST = '0.0.0.0';

const uploadsDir = path.resolve(__dirname, '../uploads');
const tempDir = path.resolve(__dirname, '../temp');
const outputDir = path.resolve(__dirname, '../output');
const dbPath = path.resolve(__dirname, '../jobs.json');

async function startServer() {
  // Ensure directories exist
  await fs.ensureDir(uploadsDir);
  await fs.ensureDir(tempDir);
  await fs.ensureDir(outputDir);

  const app = fastify({
    logger: true,
  });

  // CORS - allow local React frontend dev server
  await app.register(cors, {
    origin: '*', // For development ease
    methods: ['GET', 'POST', 'DELETE'],
  });

  // Multipart uploads (up to 500MB)
  await app.register(multipart, {
    limits: {
      fileSize: 500 * 1024 * 1024, // 500 MB
    },
  });

  // Static files server to allow serving job download links
  await app.register(fastifyStatic, {
    root: outputDir,
    prefix: '/api/downloads/', // Optional fallback
    serve: false, // Serve is manually handled in route download handler
  });

  // Initialize Job Queue & worker
  const queue = new JobQueue(dbPath);
  const worker = new QueueWorker(queue, tempDir, outputDir);

  // Register converter endpoints
  registerConverterRoutes(app, queue, uploadsDir, outputDir);

  app.get('/api/health', async () => {
    return { status: 'ok', time: Date.now() };
  });

  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`Backend listening on port ${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

startServer();
