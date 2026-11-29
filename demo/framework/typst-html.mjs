import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { escapeHtml } from './markdown.mjs';

export function compileTypstHtml({
  source,
  output,
  root,
  fontPath,
  bin = process.env.TYPST_BIN || 'typst',
}) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const args = [
    'compile',
    '--root', root,
    '--font-path', fontPath,
    '--ignore-system-fonts',
    '--features', 'html',
    '--format', 'html',
    source,
    output,
  ];
  const result = spawnSync(bin, args, { encoding: 'utf8' });
  if (result.error) throw new Error(`Unable to run Typst (${bin}): ${result.error.message}`);
  if (result.status !== 0) {
    const detail = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
    throw new Error(`Typst HTML compile failed for ${source}\n${detail}`);
  }
  if (!fs.existsSync(output)) throw new Error(`Typst did not produce ${output}`);
  return output;
}

function stripTags(value) {
  return String(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function namespaceIds(html, blockId) {
  const prefix = `${blockId}-`;
  return html
    .replace(/\bid="(loc-\d+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/\bhref="#(loc-\d+)"/g, (_, id) => `href="#${prefix}${id}"`)
    .replace(/\baria-labelledby="(loc-\d+)"/g, (_, id) => `aria-labelledby="${prefix}${id}"`)
    .replace(/\baria-describedby="(loc-\d+)"/g, (_, id) => `aria-describedby="${prefix}${id}"`);
}

function addHeadingIds(html, blockId) {
  const outline = [];
  let index = 0;
  const result = html.replace(/<h([1-6])(\s[^>]*)?>([\s\S]*?)<\/h\1>/g, (full, level, attrs = '', inner) => {
    index += 1;
    const existing = attrs.match(/\bid="([^"]+)"/)?.[1];
    const id = existing || `${blockId}-h-${index}`;
    const nextAttrs = existing ? attrs : `${attrs} id="${id}"`;
    const text = stripTags(inner);
    outline.push({ level: Number(level), text, id, depth: Number(level) - 1 });
    return `<h${level}${nextAttrs}>${inner}</h${level}>`;
  });
  return { html: result, outline };
}

export function extractTypstHtml(raw, { blockId }) {
  const styles = [...String(raw).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]);
  const bodyMatch = String(raw).match(/<body[^>]*>([\s\S]*)<\/body>/i);
  let html = bodyMatch ? bodyMatch[1] : String(raw);
  html = namespaceIds(html, blockId);
  const withIds = addHeadingIds(html, blockId);
  return {
    html: withIds.html,
    css: styles.join('\n'),
    outline: withIds.outline,
  };
}

export function renderContentBlock({
  id,
  backend,
  title,
  meta,
  html,
}) {
  const label = backend === 'typst' ? 'Typst backend' : 'Markdown backend';
  return `<section class="content-block content-block--${backend}" id="${escapeHtml(id)}" data-content-block data-backend="${backend}">
  <header class="content-block__head">
    <span class="content-block__kicker">${escapeHtml(label)}</span>
    <h2 class="content-block__title">${escapeHtml(title)}</h2>
    <p class="content-block__meta">${escapeHtml(meta)}</p>
  </header>
  <div class="content-block__body">${html}</div>
</section>`;
}
