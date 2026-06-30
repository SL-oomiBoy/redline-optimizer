import fs from 'fs-extra';
import path from 'path';
import AdmZip from 'adm-zip';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { createExtractorFromFile } from 'node-unrar-js';

const execFileAsync = promisify(execFile);

const binDir = path.resolve(__dirname, '../../../bin');
const rpfCliPath = path.join(binDir, 'rpf-cli/rpf.exe');
const keysDir = path.join(binDir, 'keys');

export async function extractZip(zipPath: string, extractTo: string): Promise<void> {
  await fs.ensureDir(extractTo);
  const zip = new AdmZip(zipPath);
  zip.extractAllTo(extractTo, true);
}

export async function extractRar(rarPath: string, extractTo: string): Promise<void> {
  await fs.ensureDir(extractTo);
  const extractor = await createExtractorFromFile({
    filepath: rarPath,
    targetPath: extractTo
  });
  
  extractor.extract();
}

/**
 * Recursively extracts RPF files found in the source directory
 */
export async function extractRpfFiles(dir: string, onProgress: (msg: string) => void): Promise<void> {
  const files = await getFilesRecursively(dir);
  const rpfFiles = files.filter(f => f.toLowerCase().endsWith('.rpf'));

  for (const rpfPath of rpfFiles) {
    onProgress(`Extracting RPF archive: ${path.basename(rpfPath)}...`);
    const outputDir = path.join(path.dirname(rpfPath), path.basename(rpfPath, '.rpf') + '_extracted');
    
    await fs.ensureDir(outputDir);

    try {
      // Run rpf-cli extract command with recursive flag
      // Usage: rpf.exe extract <ARCHIVE> -o <DIR> -r --keys <DIR>
      await execFileAsync(rpfCliPath, [
        'extract',
        rpfPath,
        '-o',
        outputDir,
        '-r',
        '--keys',
        keysDir
      ]);

      // Remove the original RPF to clean up space
      await fs.remove(rpfPath);

      // Check if the extracted directory has nested RPFs (rpf.exe -r should handle it,
      // but double check or scan again to ensure all nested are extracted)
      await extractRpfFiles(outputDir, onProgress);
    } catch (err: any) {
      console.error(`Failed to extract RPF file ${rpfPath}:`, err);
      throw new Error(`Failed to extract RPF archive ${path.basename(rpfPath)}: ${err.message || err}`);
    }
  }
}

/**
 * Scans a directory and returns all file paths recursively
 */
export async function getFilesRecursively(dir: string): Promise<string[]> {
  const dirents = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    dirents.map(async (dirent) => {
      const res = path.resolve(dir, dirent.name);
      return dirent.isDirectory() ? getFilesRecursively(res) : res;
    })
  );
  return files.flat();
}
