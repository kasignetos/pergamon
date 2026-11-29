import fs from 'node:fs';
import path from 'node:path';
import { formatPergamonIssues, loadPergamon } from 'pergamon/config';
import { compilePergamonSite } from 'pergamon/compiler';
import {
  createDefaultProviders,
  createScene,
  renderStaticPage,
  stringifyIR,
  validateIR,
} from 'pergamon/base';

const root = path.dirname(new URL(import.meta.url).pathname);
const configFile = path.join(root, 'pergamon.jsonc');
const config = await loadPergamon(configFile, { providerIds: ['html'] });
const errors = config.issues.filter((issue) => issue.severity === 'error');
if (errors.length) throw new Error(formatPergamonIssues(errors));
const sources = {
  hello: {
    provider: 'html',
    html: fs.readFileSync(path.join(root, 'hello.html'), 'utf8'),
  },
};
const { site } = compilePergamonSite(config.config, { sources });
const validation = validateIR(site);
if (!validation.ok) throw new Error(validation.errors.map((error) => `${error.path}: ${error.message}`).join('\n'));

const scene = createScene(site, site.routes[0], { providers: createDefaultProviders() });
const html = renderStaticPage(scene, {
  site,
  route: site.routes[0],
  stylesheet: '/style.css',
  script: '/app.js',
});
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(dist, 'app.js'), '// no client runtime in the minimal sample\n');
fs.copyFileSync(path.join(root, 'style.css'), path.join(dist, 'style.css'));
fs.writeFileSync(path.join(dist, 'ir.json'), stringifyIR(site));
scene.dispose();
console.log(`minimal site: ${path.relative(process.cwd(), path.join(dist, 'index.html'))}`);
