import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import path from 'path';
import fs from 'fs-extra';
import { v4 as uuidv4 } from 'uuid';
import { JobQueue } from '../queue/Queue';

interface ConvertQuery {
  spawnNameOverride?: string;
  textureBudgetOptimization?: string;
  maxTextureResolution?: string;
}

export function registerConverterRoutes(
  fastify: FastifyInstance,
  queue: JobQueue,
  uploadsDir: string,
  outputDir: string
) {
  // 1. Submit a file for conversion
  fastify.post('/api/convert', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      if (!request.isMultipart()) {
        return reply.status(400).send({ error: 'Request must be multipart/form-data' });
      }

      const parts = request.parts();
      let filename = '';
      let filepath = '';
      let spawnNameOverride: string | undefined = undefined;
      let textureBudgetOptimization = true;
      let maxTextureResolution = 1024;
      const jobId = uuidv4();

      await fs.ensureDir(uploadsDir);

      for await (const part of parts) {
        if (part.type === 'file') {
          filename = part.filename;
          filepath = path.join(uploadsDir, `${jobId}-${filename}`);
          
          // Stream file upload directly to disk
          const writeStream = fs.createWriteStream(filepath);
          await new Promise<void>((resolve, reject) => {
            part.file.pipe(writeStream);
            writeStream.on('finish', () => resolve());
            writeStream.on('error', (err) => reject(err));
          });
        } else {
          // Process text fields
          if (part.fieldname === 'spawnNameOverride' && part.value) {
            spawnNameOverride = part.value as string;
          } else if (part.fieldname === 'textureBudgetOptimization') {
            textureBudgetOptimization = part.value === 'true';
          } else if (part.fieldname === 'maxTextureResolution') {
            maxTextureResolution = parseInt(part.value as string, 10) || 1024;
          }
        }
      }

      if (!filename || !filepath) {
        return reply.status(400).send({ error: 'No file uploaded in form data' });
      }

      // Add job to the queue
      const job = queue.addJob(jobId, filename, filepath, {
        spawnNameOverride,
        textureBudgetOptimization,
        maxTextureResolution,
      });

      return reply.status(202).send({
        message: 'File uploaded and conversion queued successfully',
        jobId: job.id,
      });
    } catch (err: any) {
      console.error('Upload handler error:', err);
      return reply.status(500).send({ error: err.message || 'Failed to upload and convert file' });
    }
  });

  // 2. List all jobs
  fastify.get('/api/jobs', async (request: FastifyRequest, reply: FastifyReply) => {
    const jobs = queue.getJobs();
    // Return jobs without full local filepaths for security
    return jobs.map(({ filepath, ...rest }) => rest);
  });

  // 2.5 Clear all jobs
  fastify.delete('/api/jobs', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await queue.clearJobs(uploadsDir, outputDir);
      return { message: 'History and workspace cleaned successfully' };
    } catch (err: any) {
      return reply.status(500).send({ error: err.message || 'Failed to clear history' });
    }
  });

  // 3. Get single job status
  fastify.get('/api/jobs/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const job = queue.getJob(request.params.id);
    if (!job) {
      return reply.status(404).send({ error: 'Job not found' });
    }
    const { filepath, ...rest } = job;
    return rest;
  });

  // 4. Download converted archive
  fastify.get('/api/jobs/:id/download', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const job = queue.getJob(request.params.id);
    if (!job) {
      return reply.status(404).send({ error: 'Job not found' });
    }

    if (job.status !== 'completed') {
      return reply.status(400).send({ error: `File not ready. Job status: ${job.status}` });
    }

    // Locate the zipped output package
    const files = await fs.readdir(outputDir);
    const jobZip = files.find(f => f.startsWith(job.id + '-'));

    if (!jobZip) {
      return reply.status(404).send({ error: 'Output package not found on disk' });
    }

    const zipPath = path.join(outputDir, jobZip);
    const downloadName = jobZip.replace(`${job.id}-`, '');

    reply.header('Content-Disposition', `attachment; filename="${downloadName}"`);
    return reply.sendFile(path.basename(zipPath), outputDir);
  });
}
