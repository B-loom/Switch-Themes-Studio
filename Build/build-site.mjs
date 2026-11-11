// Assemble le site web dans Build/site à partir des mêmes sources que l'application :
// Site/ (pages du site) + Sources/Web/{js,css,img} (éditeur partagé) + Assets/layouts + documents.
// Usage : node Build/build-site.mjs   (utilisé aussi par .github/workflows/pages.yml)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'Build', 'site');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const cp = (src, dst) => fs.cpSync(path.join(root, src), path.join(out, dst ?? path.basename(src)), { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'Site'))) cp('Site/' + f, f);
for (const d of ['js', 'css', 'img']) cp('Sources/Web/' + d, d);
cp('Assets/layouts', 'layouts');
for (const f of ['README.md', 'README.fr.md', 'CHANGELOG.md', 'CHANGELOG.fr.md', 'LICENSE', 'LICENSE.fr.md', 'VERSION']) cp(f);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Site -> ' + out);
