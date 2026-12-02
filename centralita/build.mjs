// Centralita · genera el CV (LaTeX) y actualiza las secciones de la web a partir de centralita/cv.json.
// Uso en GitHub Actions:  node centralita/build.mjs          → escribe centralita/out/cv-{en,es}.tex y actualiza las páginas
//                         node centralita/build.mjs --copy   → copia los PDF compilados a los nombres públicos
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
await import('./cvbuild.js');
const B = globalThis.CVBuild;
const cv = JSON.parse(fs.readFileSync(path.join(here, 'cv.json'), 'utf8'));
const langs = ['en', 'es'];
const out = path.join(here, 'out');
if (process.argv.includes('--copy')) {
  for (const l of langs) {
    const src = path.join(out, `cv-${l}.pdf`), dst = path.join(root, (cv.pdf || {})[l] || `cv-${l}.pdf`);
    if (fs.existsSync(src)) { fs.copyFileSync(src, dst); console.log('PDF →', path.relative(root, dst)); }
  }
  process.exit(0);
}
fs.mkdirSync(out, { recursive: true });
for (const l of langs) { fs.writeFileSync(path.join(out, `cv-${l}.tex`), B.tex(cv, l)); console.log('LaTeX →', `centralita/out/cv-${l}.tex`); }
if (cv.syncWeb !== false) for (const l of langs) {
  const page = path.join(root, (cv.pages || {})[l] || (l === 'en' ? 'index.html' : 'es/index.html'));
  if (!fs.existsSync(page)) continue;
  const { html, changed } = B.applyWeb(fs.readFileSync(page, 'utf8'), B.webSections(cv, l));
  fs.writeFileSync(page, html); console.log('Web →', path.relative(root, page), changed.join(', ') || '(sin cambios)');
}
