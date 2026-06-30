import fs from 'fs-extra';
import path from 'path';
import AdmZip from 'adm-zip';
import { JobQueue, Job, TextureStat } from './Queue';
import { extractZip, extractRar, extractRpfFiles, getFilesRecursively } from '../services/extractor';
import { optimizeYtd } from '../services/optimizer';
import { organizeResourceAndGenerateManifest } from '../services/manifest';

export class QueueWorker {
  private queue: JobQueue;
  private tempDir: string;
  private outputDir: string;

  constructor(queue: JobQueue, tempDir: string, outputDir: string) {
    this.queue = queue;
    this.tempDir = tempDir;
    this.outputDir = outputDir;

    // Listen to process event
    this.queue.on('process', (job: Job) => this.processJob(job));
  }

  private async processJob(job: Job) {
    const jobWorkspace = path.join(this.tempDir, job.id);
    const uploadPath = job.filepath;
    const extractedDir = path.join(jobWorkspace, 'extracted');
    const packageDir = path.join(jobWorkspace, 'package');
    const workTempDir = path.join(jobWorkspace, 'temp');

    try {
      await fs.ensureDir(jobWorkspace);
      await fs.ensureDir(extractedDir);
      await fs.ensureDir(packageDir);
      await fs.ensureDir(workTempDir);

      // --- Step 1: Extraction ---
      this.queue.updateJobProgress(job.id, 'extracting', 10);
      
      const isZip = job.filename.toLowerCase().endsWith('.zip');
      const isRpf = job.filename.toLowerCase().endsWith('.rpf');
      const isRar = job.filename.toLowerCase().endsWith('.rar');

      if (isZip) {
        this.queue.updateJobProgress(job.id, 'extracting', 15);
        await extractZip(uploadPath, extractedDir);
        
        this.queue.updateJobProgress(job.id, 'extracting', 30);
        // Extract any nested RPF files
        await extractRpfFiles(extractedDir, (msg) => {
          this.queue.updateJobProgress(job.id, 'extracting', 45, { error: undefined });
        });
      } else if (isRar) {
        this.queue.updateJobProgress(job.id, 'extracting', 15);
        await extractRar(uploadPath, extractedDir);
        
        this.queue.updateJobProgress(job.id, 'extracting', 30);
        // Extract any nested RPF files
        await extractRpfFiles(extractedDir, (msg) => {
          this.queue.updateJobProgress(job.id, 'extracting', 45, { error: undefined });
        });
      } else if (isRpf) {
        this.queue.updateJobProgress(job.id, 'extracting', 25);
        // Copy the RPF file to extracted folder first
        const destRpf = path.join(extractedDir, job.filename);
        await fs.copy(uploadPath, destRpf);
        await extractRpfFiles(extractedDir, (msg) => {
          this.queue.updateJobProgress(job.id, 'extracting', 45);
        });
      } else {
        throw new Error('Unsupported file extension. Only .zip, .rar and .rpf files are allowed.');
      }

      // --- Step 2: Search for assets & Optimize YTD Textures ---
      this.queue.updateJobProgress(job.id, 'optimizing', 50);

      const allFiles = await getFilesRecursively(extractedDir);
      const ytdFiles = allFiles.filter(f => f.toLowerCase().endsWith('.ytd'));
      
      let totalOriginalSize = 0;
      let totalOptimizedSize = 0;
      const texturesOptimizedList: TextureStat[] = [];

      for (const ytdPath of ytdFiles) {
        const stats = await fs.stat(ytdPath);
        totalOriginalSize += stats.size;

        if (job.options.textureBudgetOptimization) {
          const optResult = await optimizeYtd(
            ytdPath, 
            workTempDir, 
            job.options.maxTextureResolution, 
            (msg) => {
              // Update state message
            }
          );

          if (optResult.optimized && optResult.optimizedSize) {
            totalOptimizedSize += optResult.optimizedSize;
            texturesOptimizedList.push(...optResult.texturesOptimized);
          } else {
            totalOptimizedSize += stats.size;
          }
        } else {
          totalOptimizedSize += stats.size;
        }
      }

      // --- Step 3: Organise Files & Generate Manifest ---
      this.queue.updateJobProgress(job.id, 'processing', 70);

      const resourceLayout = await organizeResourceAndGenerateManifest(
        extractedDir,
        packageDir,
        job.options.spawnNameOverride
      );

      // --- Step 4: Package into Final Zip ---
      this.queue.updateJobProgress(job.id, 'packaging', 85);
      
      await fs.ensureDir(this.outputDir);
      const outputZipName = `${resourceLayout.spawnName}-fivem.zip`;
      const outputZipPath = path.join(this.outputDir, `${job.id}-${outputZipName}`);

      const zip = new AdmZip();
      // Add the final resource folder under the spawn name inside the zip
      zip.addLocalFolder(packageDir, resourceLayout.spawnName);
      await new Promise<void>((resolve, reject) => {
        zip.writeZip(outputZipPath, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // --- Step 5: Complete ---
      const downloadUrl = `/api/jobs/${job.id}/download`;
      const finalStats: Job['stats'] = {
        spawnName: resourceLayout.spawnName,
        originalSize: totalOriginalSize || (await fs.stat(uploadPath)).size,
        optimizedSize: totalOptimizedSize || (await fs.stat(uploadPath)).size,
        texturesOptimized: texturesOptimizedList,
      };

      this.queue.finishJob(job.id, downloadUrl, finalStats);

    } catch (err: any) {
      console.error(`Worker failed processing job ${job.id}:`, err);
      this.queue.failJob(job.id, err.message || 'Unknown processing error');
    } finally {
      // Clean up the job's temporary workspace directory (keep the uploaded file and output zip)
      await fs.remove(jobWorkspace).catch(() => {});
    }
  }
}
