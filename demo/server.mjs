import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, 'dist');
const resourcesDir = path.join(rootDir, '..', 'resources');
const port = Number(process.env.DEMO_PORT || 4321);
const host = process.env.DEMO_HOST || '127.0.0.1';

const FONT_ALIASES = new Map([
  ['Gentium-Regular.ttf', 'Gentium-7.000/Gentium-Regular.ttf'],
  ['Gentium-Bold.ttf', 'Gentium-7.000/Gentium-Bold.ttf'],
  ['Gentium-Italic.ttf', 'Gentium-7.000/Gentium-Italic.ttf'],
]);

const MIME = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.ttf', 'font/ttf'],
  ['.otf', 'font/otf'],
  ['.woff2', 'font/woff2'],
]);

function safeJoin(base, requestPath) {
  const candidate = path.resolve(base, `.${requestPath}`);
  if (candidate !== base && !candidate.startsWith(`${base}${path.sep}`)) return null;
  return candidate;
}

function sendFile(res, file, status = 200) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch (_) {
    return false;
  }
  if (!stat.isFile()) return false;

  const type = MIME.get(path.extname(file).toLowerCase()) || 'application/octet-stream';
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(file).pipe(res);
  return true;
}

function sendNotFound(res) {
  const notFound = path.join(distDir, '404.html');
  if (fs.existsSync(notFound)) {
    sendFile(res, notFound, 404);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, '');
  if (pathname === '/') {
    res.writeHead(302, { Location: '/index' });
    res.end();
    return;
  }

  if (pathname === '/three') {
    res.writeHead(302, { Location: '/three/index' });
    res.end();
    return;
  }

  if (pathname === '/l1') {
    res.writeHead(302, { Location: '/l1/index' });
    res.end();
    return;
  }

  if (pathname === '/l2') {
    res.writeHead(302, { Location: '/l2/index' });
    res.end();
    return;
  }

  if (pathname === '/l3') {
    res.writeHead(302, { Location: '/l3/index' });
    res.end();
    return;
  }

  if (pathname === '/l4') {
    res.writeHead(302, { Location: '/l4/index' });
    res.end();
    return;
  }


  // Fonts come from the linked resources directory for this local demo.
  if (pathname.startsWith('/assets/fonts/')) {
    const name = pathname.slice('/assets/fonts/'.length);
    const extension = path.extname(name).toLowerCase();
    if (!['.ttf', '.otf', '.woff2'].includes(extension)) {
      sendNotFound(res);
      return;
    }
    const relative = FONT_ALIASES.get(name) ?? name;
    const file = safeJoin(resourcesDir, `/${relative}`);
    if (!file || !sendFile(res, file)) sendNotFound(res);
    return;
  }

  if (pathname.startsWith('/assets/') || pathname === '/favicon.ico') {
    const file = safeJoin(distDir, pathname);
    if (!file || !sendFile(res, file)) sendNotFound(res);
    return;
  }

  // 三原语 demo 是单壳 SPA：/three/index、/three/menu、/three/about 都回落到同一个壳。
  if (pathname.startsWith('/three/')) {
    if (sendFile(res, path.join(distDir, 'three', 'index.html'))) return;
  }

  // Astro adapter 产物：/astro/hello/、/astro/_astro/*。
  if (pathname.startsWith('/astro/')) {
    const file = safeJoin(path.join(distDir, 'astro'), pathname.slice('/astro'.length));
    if (file) {
      if (sendFile(res, file)) return;
      if (sendFile(res, path.join(file, 'index.html'))) return;
    }
  }

  // L1/L2/L3 是逐路由静态页；直接打开任意路由都落到对应 HTML。
  for (const layer of ['l1', 'l2', 'l3', 'l4']) {
    if (!pathname.startsWith(`/${layer}/`)) continue;
    const rel = pathname.slice(`/${layer}/`.length);
    const direct = safeJoin(path.join(distDir, layer), `/${rel}`);
    if (direct) {
      if (sendFile(res, `${direct}.html`)) return;
      if (sendFile(res, path.join(direct, 'index.html'))) return;
    }
    if (sendFile(res, path.join(distDir, layer, 'index.html'))) return;
  }

  const clean = safeJoin(distDir, pathname);
  if (!clean) {
    sendNotFound(res);
    return;
  }

  // /menu -> dist/menu.html; /menu/tech -> dist/menu/tech.html
  if (sendFile(res, `${clean}.html`)) return;
  if (sendFile(res, path.join(clean, 'index.html'))) return;
  sendNotFound(res);
});

server.listen(port, host, () => {
  console.log(`Pergamon demo: http://localhost:${port}/index`);
  console.log(`Serving ${distDir}`);
  console.log(`Fonts from ${resourcesDir}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
