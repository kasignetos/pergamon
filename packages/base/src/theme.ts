import type { IRAppearance } from './ir.ts';

export type ThemeTokenValue = string | number;

export interface ThemeDefinition {
  id: string;
  /** CSS selector; defaults to [data-theme="id"]. */
  selector?: string;
  tokens: Record<string, ThemeTokenValue>;
}

export interface ThemeSheet {
  themes: ThemeDefinition[];
  defaultTheme: string;
}

export function cssVarName(token: string): string {
  return `--p-${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

export function themeToStyle(theme: ThemeDefinition): Record<string, string> {
  const style: Record<string, string> = {};
  for (const [token, value] of Object.entries(theme.tokens)) {
    style[cssVarName(token)] = String(value);
  }
  return style;
}

export function themesToCss(sheet: ThemeSheet): string {
  const chunks: string[] = [];
  for (const theme of sheet.themes) {
    const selector = theme.selector ?? `[data-theme="${theme.id}"]`;
    const declarations = Object.entries(theme.tokens)
      .map(([token, value]) => `  ${cssVarName(token)}: ${String(value)};`)
      .join('\n');
    chunks.push(`${selector} {\n${declarations}\n}`);
  }
  return `${chunks.join('\n\n')}\n`;
}

export function styleToCssText(style: Record<string, string | number | undefined>): string {
  return Object.entries(style)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([name, value]) => {
      const cssName = name.startsWith('--') ? name : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      return `${cssName}:${String(value)}`;
    })
    .join(';');
}

export function appearanceStyle(appearance: IRAppearance | undefined): Record<string, string> {
  if (!appearance?.tokens) return {};
  const style: Record<string, string> = {};
  for (const [token, value] of Object.entries(appearance.tokens)) {
    style[cssVarName(token)] = String(value);
  }
  return style;
}

export function appearanceClass(appearance: IRAppearance | undefined, fallback = 'default'): string {
  const variant = appearance?.variant ?? fallback;
  return `p-variant-${variant.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}
