import fs from 'fs-extra';
import path from 'path';

export interface ResourceLayout {
  spawnName: string;
  dataFiles: string[];
}

/**
 * Organizes files into a standard FiveM resource structure and compiles fxmanifest.lua
 */
export async function organizeResourceAndGenerateManifest(
  extractedDir: string,
  packageDir: string,
  spawnNameOverride?: string
): Promise<ResourceLayout> {
  const allFiles = await getFiles(extractedDir);
  
  // 1. Detect spawn name
  let spawnName = '';
  if (spawnNameOverride) {
    spawnName = spawnNameOverride.trim().toLowerCase();
  } else {
    // Find .yft files to determine spawn name
    const yftFiles = allFiles.filter(f => f.toLowerCase().endsWith('.yft'));
    const baseNames = yftFiles.map(f => {
      const name = path.basename(f, '.yft');
      // Strip common suffixes
      return name.replace(/_hi$/i, '').replace(/\+hi$/i, '').toLowerCase();
    });

    // Take the most common or first name
    if (baseNames.length > 0) {
      spawnName = baseNames[0];
    }
  }

  // Fallback to checking vehicles.meta if no .yft name was found
  const metaFiles = allFiles.filter(f => f.toLowerCase().endsWith('.meta') || f.toLowerCase().endsWith('.xml'));
  const vehiclesMeta = metaFiles.find(f => path.basename(f).toLowerCase().includes('vehicles.meta') || path.basename(f).toLowerCase().includes('vehicles.xml'));
  
  if (!spawnName && vehiclesMeta) {
    try {
      const content = await fs.readFile(vehiclesMeta, 'utf-8');
      const match = content.match(/<modelName>(.*?)<\/modelName>/i);
      if (match && match[1]) {
        spawnName = match[1].trim().toLowerCase();
      }
    } catch (err) {
      console.error('Failed to parse vehicles.meta for spawn name:', err);
    }
  }

  // Final fallback to folder name if everything fails
  if (!spawnName) {
    spawnName = 'custom_vehicle';
  }

  // Clean the spawn name from invalid path characters
  spawnName = spawnName.replace(/[^a-z0-9_-]/gi, '_').toLowerCase();

  // 2. Setup standard directories
  const streamDir = path.join(packageDir, 'stream');
  const dataDir = path.join(packageDir, 'data');
  await fs.ensureDir(streamDir);
  await fs.ensureDir(dataDir);

  // 3. Move 3D assets to /stream
  const modelsAndTextures = allFiles.filter(f => {
    const ext = f.toLowerCase();
    return ext.endsWith('.yft') || ext.endsWith('.ytd') || ext.endsWith('.ydr') || ext.endsWith('.ydd');
  });

  for (const file of modelsAndTextures) {
    await fs.move(file, path.join(streamDir, path.basename(file)), { overwrite: true });
  }

  // 4. Move and standardize meta files to /data
  const standardMetaFiles: { [key: string]: string } = {
    'vehicles': 'vehicles.meta',
    'handling': 'handling.meta',
    'carcols': 'carcols.meta',
    'carvariations': 'carvariations.meta',
    'vehiclelayouts': 'vehiclelayouts.meta'
  };

  const detectedDataFiles: string[] = [];

  for (const file of metaFiles) {
    const fileName = path.basename(file).toLowerCase();
    
    // Check if file matches any of our standard meta files
    let matchedKey = '';
    for (const key of Object.keys(standardMetaFiles)) {
      if (fileName.includes(key)) {
        matchedKey = key;
        break;
      }
    }

    if (matchedKey) {
      const destName = standardMetaFiles[matchedKey];
      await fs.move(file, path.join(dataDir, destName), { overwrite: true });
      if (!detectedDataFiles.includes(destName)) {
        detectedDataFiles.push(destName);
      }
    }
  }

  // 5. Generate fxmanifest.lua
  const manifestPath = path.join(packageDir, 'fxmanifest.lua');
  const manifestContent = generateManifestLua(detectedDataFiles);
  await fs.writeFile(manifestPath, manifestContent, 'utf-8');

  return {
    spawnName,
    dataFiles: detectedDataFiles
  };
}

function generateManifestLua(dataFiles: string[]): string {
  let manifest = `fx_version 'cerulean'
game 'gta5'

author 'FiveM Vehicle Converter'
description 'Auto-converted FiveM vehicle resource'

files {\n`;

  // Register meta files in files section
  dataFiles.forEach(file => {
    manifest += `  'data/${file}',\n`;
  });
  manifest += `}\n\n`;

  // Map manifest keys to files
  const manifestMappings: { [key: string]: string } = {
    'vehicles.meta': `data_file 'VEHICLE_METADATA_FILE' 'data/vehicles.meta'`,
    'handling.meta': `data_file 'HANDLING_FILE' 'data/handling.meta'`,
    'carcols.meta': `data_file 'CARCOLS_FILE' 'data/carcols.meta'`,
    'carvariations.meta': `data_file 'VEHICLE_VARIATION_FILE' 'data/carvariations.meta'`,
    'vehiclelayouts.meta': `data_file 'VEHICLE_LAYOUTS_FILE' 'data/vehiclelayouts.meta'`
  };

  dataFiles.forEach(file => {
    if (manifestMappings[file]) {
      manifest += `${manifestMappings[file]}\n`;
    }
  });

  return manifest;
}

async function getFiles(dir: string): Promise<string[]> {
  const dirents = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    dirents.map(async (dirent) => {
      const res = path.resolve(dir, dirent.name);
      return dirent.isDirectory() ? getFiles(res) : res;
    })
  );
  return files.flat();
}
