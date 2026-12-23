#!/usr/bin/env node
/**
 * Build clean, store-compliant Chrome/Edge and Firefox MV3 ZIP packages
 * into dist-packages/ (NEVER inside public web/dist/).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const OUT_DIR = path.join(ROOT, 'dist-packages');
const WEB_DIST = path.join(ROOT, 'web', 'dist');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Guardrail: verify zero ZIPs exist inside public web/dist
const webFiles = fs.readdirSync(WEB_DIST);
const leakedZips = webFiles.filter((f) => f.toLowerCase().endsWith('.zip'));
if (leakedZips.length > 0) {
  throw new Error(`Security guardrail failed: ZIP found inside public web/dist: ${leakedZips.join(', ')}`);
}

// Validate manifests & icons
const chromeManifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8'));
const firefoxManifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.firefox.json'), 'utf8'));

if (chromeManifest.manifest_version !== 3) throw new Error('Chrome manifest must be MV3');
if (chromeManifest.name.length > 75) throw new Error('Manifest name exceeds 75 chars');
if (chromeManifest.description.length > 132) throw new Error('Manifest description exceeds 132 chars');

for (const size of ['16', '48', '128']) {
  const rel = chromeManifest.icons[size];
  const full = path.join(EXT_DIR, rel);
  if (!fs.existsSync(full)) throw new Error(`Missing required icon: ${full}`);
}

const version = chromeManifest.version;

function stageAndZip(targetName, manifestObj) {
  const stageDir = path.join(OUT_DIR, `_stage_${targetName}`);
  const zipPath = path.join(OUT_DIR, `pitchscope-${targetName}-v${version}.zip`);

  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.rmSync(zipPath, { force: true });
  fs.mkdirSync(stageDir, { recursive: true });

  // Copy only runtime extension files
  fs.cpSync(path.join(EXT_DIR, 'icons'), path.join(stageDir, 'icons'), { recursive: true });
  fs.cpSync(path.join(EXT_DIR, 'src'), path.join(stageDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(stageDir, 'manifest.json'), JSON.stringify(manifestObj, null, 2) + '\n', 'utf8');

  // Zip via Python zipfile for cross-platform forward-slash ZIP paths (required by Chrome/Firefox stores!)
  const pyCode = `
import os, zipfile, sys
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(src):
        for fn in sorted(files):
            full = os.path.join(root, fn)
            rel = os.path.relpath(full, src).replace('\\\\', '/')
            zf.write(full, rel)
`;
  execFileSync('python', ['-c', pyCode, stageDir, zipPath], { stdio: 'inherit' });
  fs.rmSync(stageDir, { recursive: true, force: true });

  const kb = (fs.statSync(zipPath).size / 1024).toFixed(1);
  console.log(`Built ${path.basename(zipPath)} (${kb} KB)`);
}

stageAndZip('chrome', chromeManifest);
stageAndZip('firefox', firefoxManifest);
console.log('PRO_ZIP_IN_DIST=False verified.');
