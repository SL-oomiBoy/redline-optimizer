import fs from 'fs-extra';
import path from 'path';
import Jimp from 'jimp';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { TextureStat } from '../queue/Queue';

const execFileAsync = promisify(execFile);

const binDir = path.resolve(__dirname, '../../../bin');
const ytdToolPath = path.join(binDir, 'ytdtool/YTDToolio.exe');

export interface OptimizationResult {
  optimized: boolean;
  originalSize: number;
  optimizedSize?: number;
  texturesOptimized: TextureStat[];
}

/**
 * Checks if a YTD file needs downscaling and performs it if necessary.
 */
export async function optimizeYtd(
  ytdPath: string,
  tempDir: string,
  maxResolution: number,
  onProgress: (msg: string) => void
): Promise<OptimizationResult> {
  const stats = await fs.stat(ytdPath);
  const originalSize = stats.size;
  const sizeLimit = 16 * 1024 * 1024; // 16 MB

  if (originalSize <= sizeLimit) {
    return {
      optimized: false,
      originalSize,
      texturesOptimized: [],
    };
  }

  onProgress(`Texture budget exceeded for ${path.basename(ytdPath)} (${(originalSize / (1024 * 1024)).toFixed(2)} MB). Starting downscaling...`);

  const unpackDir = path.join(tempDir, `unpack_${path.basename(ytdPath, '.ytd')}`);
  await fs.ensureDir(unpackDir);

  try {
    // 1. Unpack YTD via YTDToolio
    // Usage: YTDToolio.exe unpack <file> -d <destination>
    onProgress(`Unpacking texture dictionary...`);
    await execFileAsync(ytdToolPath, ['unpack', ytdPath, '-d', unpackDir]);

    // Find all PNG files in the unpacked folder
    const files = await fs.readdir(unpackDir);
    const pngFiles = files.filter(f => f.toLowerCase().endsWith('.png'));
    const texturesOptimized: TextureStat[] = [];

    onProgress(`Downscaling textures exceeding ${maxResolution}px...`);
    for (const pngFile of pngFiles) {
      const pngPath = path.join(unpackDir, pngFile);
      const originalFileStats = await fs.stat(pngPath);
      const originalFileSize = originalFileStats.size;

      try {
        const image = await Jimp.read(pngPath);
        const w = image.getWidth();
        const h = image.getHeight();
        const dimBefore = `${w}x${h}`;

        if (w > maxResolution || h > maxResolution) {
          if (w > h) {
            image.resize(maxResolution, Jimp.AUTO);
          } else {
            image.resize(Jimp.AUTO, maxResolution);
          }

          await image.writeAsync(pngPath);

          const newImage = await Jimp.read(pngPath);
          const newW = newImage.getWidth();
          const newH = newImage.getHeight();
          const dimAfter = `${newW}x${newH}`;
          const newFileStats = await fs.stat(pngPath);
          const newFileSize = newFileStats.size;

          texturesOptimized.push({
            name: pngFile,
            originalSize: originalFileSize,
            optimizedSize: newFileSize,
            dimensionsBefore: dimBefore,
            dimensionsAfter: dimAfter,
          });
        }
      } catch (jimpErr) {
        console.error(`Jimp failed to process texture ${pngFile}:`, jimpErr);
        // Continue with other textures even if one fails
      }
    }

    if (texturesOptimized.length > 0) {
      onProgress(`Repacking texture dictionary...`);
      // Delete the original YTD file first to avoid issues
      await fs.remove(ytdPath);

      // 2. Repack folder back via YTDToolio
      // Usage: YTDToolio.exe pack <directory> -d <destination>
      await execFileAsync(ytdToolPath, ['pack', unpackDir, '-d', ytdPath]);

      const newYtdStats = await fs.stat(ytdPath);
      const optimizedSize = newYtdStats.size;

      onProgress(`Texture dictionary repacked. New size: ${(optimizedSize / (1024 * 1024)).toFixed(2)} MB (Saved ${((originalSize - optimizedSize) / (1024 * 1024)).toFixed(2)} MB).`);

      return {
        optimized: true,
        originalSize,
        optimizedSize,
        texturesOptimized,
      };
    } else {
      onProgress(`No textures exceeded the budget criteria. Leaving texture dictionary intact.`);
      return {
        optimized: false,
        originalSize,
        texturesOptimized: [],
      };
    }
  } catch (err: any) {
    console.error(`Texture optimization failed for ${ytdPath}:`, err);
    throw new Error(`Failed to optimize texture dictionary ${path.basename(ytdPath)}: ${err.message || err}`);
  } finally {
    // Clean up temporary unpack directory
    await fs.remove(unpackDir).catch(() => {});
  }
}
