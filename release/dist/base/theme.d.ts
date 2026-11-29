import type { IRAppearance } from './ir.js';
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
export declare function cssVarName(token: string): string;
export declare function themeToStyle(theme: ThemeDefinition): Record<string, string>;
export declare function themesToCss(sheet: ThemeSheet): string;
export declare function styleToCssText(style: Record<string, string | number | undefined>): string;
export declare function appearanceStyle(appearance: IRAppearance | undefined): Record<string, string>;
export declare function appearanceClass(appearance: IRAppearance | undefined, fallback?: string): string;
