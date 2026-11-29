import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { escapeHtml } from './markdown.mjs';

export function compileTypst({ source, output, root, fontPath, bin = process.env.TYPST_BIN || 'typst' }) {
  fs.mkdirSync(path.dirname(output), { recursive: true });

  const args = [
    'compile',
    '--root', root,
    '--font-path', fontPath,
    '--ignore-system-fonts',
    '--format', 'svg',
    source,
    output,
  ];

  const result = spawnSync(bin, args, { encoding: 'utf8' });
  if (result.error) {
    throw new Error(`Unable to run Typst (${bin}): ${result.error.message}`);
  }
  if (result.status !== 0) {
    const detail = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
    throw new Error(`Typst compile failed for ${source}\n${detail}`);
  }
  if (!fs.existsSync(output)) {
    throw new Error(`Typst did not produce ${output}`);
  }

  return output;
}

export function normalizeSvg(raw, { title, className = 'typst-svg' }) {
  const svg = String(raw)
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  const match = svg.match(/<svg\b([^>]*)>/);
  if (!match) throw new Error('Typst output is not an SVG');

  const attributes = match[1];
  const viewBox = attributes.match(/viewBox="([^"]+)"/)?.[1];
  if (!viewBox) throw new Error('Typst SVG has no viewBox');

  const safeTitle = escapeHtml(title);
  const opening = [
    '<svg',
    ` viewBox="${viewBox}"`,
    ' xmlns="http://www.w3.org/2000/svg"',
    ' xmlns:xlink="http://www.w3.org/1999/xlink"',
    ` class="${className}"`,
    ' role="img"',
    ` aria-label="${safeTitle}"`,
    ' focusable="false"',
    ' preserveAspectRatio="xMidYMid meet"',
    '>',
    `<title>${safeTitle}</title>`,
  ].join('');

  return svg.replace(/<svg\b[^>]*>/, opening);
}
