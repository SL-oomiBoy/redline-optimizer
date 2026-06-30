import fs from 'fs-extra';
import path from 'path';
import { EventEmitter } from 'events';

export interface TextureStat {
  name: string;
  originalSize: number;
  optimizedSize: number;
  dimensionsBefore: string;
  dimensionsAfter: string;
}

export interface Job {
  id: string;
  filename: string;
  filepath: string;
  status: 'queued' | 'extracting' | 'processing' | 'optimizing' | 'packaging' | 'completed' | 'failed';
  progress: number;
  options: {
    spawnNameOverride?: string;
    textureBudgetOptimization: boolean;
    maxTextureResolution: number;
  };
  stats?: {
    spawnName?: string;
    originalSize: number;
    optimizedSize?: number;
    texturesOptimized: TextureStat[];
  };
  error?: string;
  downloadUrl?: string;
  createdAt: number;
  completedAt?: number;
}

export class JobQueue extends EventEmitter {
  private jobs: Map<string, Job> = new Map();
  private pendingIds: string[] = [];
  private activeCount = 0;
  private maxConcurrency = 1;
  private dbPath: string;

  constructor(dbPath: string) {
    super();
    this.dbPath = dbPath;
    this.loadJobs();
  }

  private async loadJobs() {
    try {
      if (await fs.pathExists(this.dbPath)) {
        const data = await fs.readJson(this.dbPath);
        if (Array.isArray(data)) {
          data.forEach((job: Job) => {
            // Reset active/processing status if server crashed/restarted
            if (job.status !== 'completed' && job.status !== 'failed') {
              job.status = 'failed';
              job.error = 'Job interrupted due to server restart';
            }
            this.jobs.set(job.id, job);
          });
        }
      }
    } catch (err) {
      console.error('Failed to load jobs database:', err);
    }
  }

  private async saveJobs() {
    try {
      await fs.ensureDir(path.dirname(this.dbPath));
      await fs.writeJson(this.dbPath, Array.from(this.jobs.values()), { spaces: 2 });
    } catch (err) {
      console.error('Failed to save jobs database:', err);
    }
  }

  public addJob(
    id: string,
    filename: string,
    filepath: string,
    options: Job['options']
  ): Job {
    const job: Job = {
      id,
      filename,
      filepath,
      status: 'queued',
      progress: 0,
      options,
      createdAt: Date.now(),
    };

    this.jobs.set(id, job);
    this.pendingIds.push(id);
    this.saveJobs();
    
    // Trigger queue processing
    process.nextTick(() => this.processNext());
    
    return job;
  }

  public getJob(id: string): Job | undefined {
    return this.jobs.get(id);
  }

  public getJobs(): Job[] {
    return Array.from(this.jobs.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  public async clearJobs(uploadsDir: string, outputDir: string) {
    this.jobs.clear();
    this.pendingIds = [];
    this.activeCount = 0;
    await fs.emptyDir(uploadsDir).catch(() => {});
    await fs.emptyDir(outputDir).catch(() => {});
    await this.saveJobs();
  }

  public updateJobProgress(id: string, status: Job['status'], progress: number, extra?: Partial<Job>) {
    const job = this.jobs.get(id);
    if (job) {
      job.status = status;
      job.progress = Math.min(100, Math.max(0, progress));
      if (extra) {
        Object.assign(job, extra);
      }
      this.emit('progress', job);
      this.saveJobs();
    }
  }

  public finishJob(id: string, downloadUrl: string, stats: Job['stats']) {
    const job = this.jobs.get(id);
    if (job) {
      job.status = 'completed';
      job.progress = 100;
      job.downloadUrl = downloadUrl;
      job.stats = stats;
      job.completedAt = Date.now();
      this.emit('completed', job);
      this.saveJobs();
      
      this.activeCount--;
      process.nextTick(() => this.processNext());
    }
  }

  public failJob(id: string, error: string) {
    const job = this.jobs.get(id);
    if (job) {
      job.status = 'failed';
      job.error = error;
      job.completedAt = Date.now();
      this.emit('failed', job);
      this.saveJobs();
      
      this.activeCount--;
      process.nextTick(() => this.processNext());
    }
  }

  private async processNext() {
    if (this.activeCount >= this.maxConcurrency || this.pendingIds.length === 0) {
      return;
    }

    const nextId = this.pendingIds.shift();
    if (!nextId) return;

    const job = this.jobs.get(nextId);
    if (!job) {
      process.nextTick(() => this.processNext());
      return;
    }

    this.activeCount++;
    this.emit('process', job);
  }
}
