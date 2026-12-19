import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pdfjsRoot = path.join(root, 'node_modules', 'pdfjs-dist');
const outRoot = path.join(root, 'public', 'pdfjs');

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

fs.mkdirSync(outRoot, { recursive: true });

copyDir(path.join(pdfjsRoot, 'cmaps'), path.join(outRoot, 'cmaps'));
copyDir(path.join(pdfjsRoot, 'standard_fonts'), path.join(outRoot, 'standard_fonts'));
copyDir(path.join(pdfjsRoot, 'wasm'), path.join(outRoot, 'wasm'));

const workerSrc = path.join(pdfjsRoot, 'build', 'pdf.worker.min.mjs');
if (fs.existsSync(workerSrc)) {
  fs.copyFileSync(workerSrc, path.join(outRoot, 'pdf.worker.min.mjs'));
}

console.log('Copied PDF.js assets (cmaps, standard_fonts, wasm, worker) to public/pdfjs');
