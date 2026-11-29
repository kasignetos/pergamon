import fs from 'node:fs';
import path from 'node:path';
import { parseFrontmatter } from './markdown.mjs';

function walk(directory) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(full);
  }
  return files;
}

function normalizePath(value) {
  if (!value) return null;
  let result = String(value).trim();
  if (!result.startsWith('/')) result = `/${result}`;
  result = result.replace(/\/+/g, '/').replace(/\/$/, '');
  return result || '/';
}

export function loadRoutes(pagesDir) {
  const files = walk(pagesDir).sort();
  const routes = files.map((file) => {
    const raw = fs.readFileSync(file, 'utf8');
    const { data } = parseFrontmatter(raw);
    const relative = path.relative(pagesDir, file).replaceAll(path.sep, '/');
    let routePath = `/${relative.replace(/\.md$/, '')}`;

    // menu/index.md -> /menu（根 index.md 仍保留为 /index，作为 demo 入口）
    if (relative.endsWith('/index.md')) {
      routePath = routePath.slice(0, -'/index'.length) || '/';
    }

    routePath = normalizePath(routePath);

    const segments = routePath.split('/').filter(Boolean);
    const derivedParent =
      segments.length > 1 ? `/${segments.slice(0, -1).join('/')}` : null;
    const parent = normalizePath(data.parent ?? derivedParent);

    return {
      path: routePath,
      file,
      raw,
      title: data.title || path.basename(relative, '.md'),
      summary: data.summary || '',
      kind: data.kind || '页面',
      order: Number(data.order ?? 100),
      parent,
      depth: segments.length,
      typst: data.typst || null,
      lab: data.lab || null,
      body: null,
      html: null,
      children: [],
      siblings: [],
      parentTitle: null,
    };
  });

  const byPath = new Map(routes.map((route) => [route.path, route]));

  for (const route of routes) {
    if (route.parent && !byPath.has(route.parent)) {
      throw new Error(`Route ${route.path} references missing parent ${route.parent}`);
    }
  }

  const groups = new Map();
  for (const route of routes) {
    const key = route.parent ?? '__root__';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(route);
  }

  for (const group of groups.values()) {
    group.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'zh-CN'));
    const paths = group.map((route) => route.path);
    for (const route of group) {
      route.siblings = paths;
      route.children = [];
    }
  }

  for (const route of routes) {
    if (route.parent) {
      const parent = byPath.get(route.parent);
      route.parentTitle = parent.title;
      parent.children.push(route);
    }
  }

  for (const route of routes) {
    route.children.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'zh-CN'));
    route.siblings = (groups.get(route.parent ?? '__root__') || []).map((item) => item.path);
  }

  return { routes, byPath, roots: groups.get('__root__') || [] };
}
