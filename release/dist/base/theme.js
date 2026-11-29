export function cssVarName(token) {
    return `--p-${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}
export function themeToStyle(theme) {
    const style = {};
    for (const [token, value] of Object.entries(theme.tokens)) {
        style[cssVarName(token)] = String(value);
    }
    return style;
}
export function themesToCss(sheet) {
    const chunks = [];
    for (const theme of sheet.themes) {
        const selector = theme.selector ?? `[data-theme="${theme.id}"]`;
        const declarations = Object.entries(theme.tokens)
            .map(([token, value]) => `  ${cssVarName(token)}: ${String(value)};`)
            .join('\n');
        chunks.push(`${selector} {\n${declarations}\n}`);
    }
    return `${chunks.join('\n\n')}\n`;
}
export function styleToCssText(style) {
    return Object.entries(style)
        .filter(([, value]) => value !== undefined && value !== '')
        .map(([name, value]) => {
        const cssName = name.startsWith('--') ? name : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        return `${cssName}:${String(value)}`;
    })
        .join(';');
}
export function appearanceStyle(appearance) {
    if (!appearance?.tokens)
        return {};
    const style = {};
    for (const [token, value] of Object.entries(appearance.tokens)) {
        style[cssVarName(token)] = String(value);
    }
    return style;
}
export function appearanceClass(appearance, fallback = 'default') {
    const variant = appearance?.variant ?? fallback;
    return `p-variant-${variant.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}
