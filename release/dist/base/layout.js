export function length(value) {
    if (value === undefined)
        return undefined;
    if (typeof value === 'number')
        return `${value}px`;
    if (value === 'fill')
        return '100%';
    if (value === 'hug')
        return 'fit-content';
    return value;
}
export function sizeStyle(size) {
    if (!size)
        return {};
    return {
        width: length(size.width),
        height: length(size.height),
        minWidth: length(size.minWidth),
        maxWidth: length(size.maxWidth),
        minHeight: length(size.minHeight),
        maxHeight: length(size.maxHeight),
        aspectRatio: size.aspect === undefined ? undefined : String(size.aspect),
    };
}
/** 核心只有锚点；row/column/grid 是 layout 扩展，不进入原语类。 */
export function anchorStyle(position) {
    if (!position)
        return { left: 0, top: 0 };
    const anchor = position.anchor ?? 'top-left';
    const [vertical, horizontal] = splitAnchor(anchor);
    const style = {};
    const x = position.offset?.x;
    const y = position.offset?.y;
    const offsetX = x === undefined ? undefined : length(x);
    const offsetY = y === undefined ? undefined : length(y);
    if (horizontal === 'left')
        style.left = '0px';
    else if (horizontal === 'right')
        style.right = '0px';
    else
        style.left = '50%';
    if (vertical === 'top')
        style.top = '0px';
    else if (vertical === 'bottom')
        style.bottom = '0px';
    else
        style.top = '50%';
    const tx = axisTranslate(horizontal === 'center', offsetX);
    const ty = axisTranslate(vertical === 'center', offsetY);
    style.transform = `translate(${tx}, ${ty})`;
    return { ...style, ...sizeStyle(position.size) };
}
export function overflowStyle(position) {
    if (!position?.overflow)
        return {};
    const overflow = position.overflow;
    return { overflow: overflow === 'clip' ? 'hidden' : overflow };
}
function splitAnchor(anchor) {
    if (anchor === 'center')
        return ['center', 'center'];
    const [vertical, horizontal] = anchor.split('-');
    const v = vertical === 'center' ? 'center' : vertical;
    const h = horizontal === 'center' ? 'center' : horizontal;
    return [v, h];
}
export function row(options = {}) {
    return { type: 'row', ...options };
}
export function column(options = {}) {
    return { type: 'column', ...options };
}
export function grid(columns, options = {}) {
    return { type: 'grid', columns, ...options };
}
export function layoutStyle(layout) {
    if (!layout || layout.type === 'anchor')
        return {};
    if (layout.type === 'row' || layout.type === 'column') {
        return {
            display: 'flex',
            flexDirection: layout.type,
            flexWrap: layout.wrap ? 'wrap' : undefined,
            gap: length(layout.gap),
            alignItems: layout.align,
            justifyContent: layout.justify,
        };
    }
    if (layout.type === 'grid') {
        const columns = layout.columns;
        const template = typeof columns === 'number' ? `repeat(${columns}, minmax(0, 1fr))` : columns;
        const rows = layout.rows;
        return {
            display: 'grid',
            gridTemplateColumns: template,
            gridTemplateRows: typeof rows === 'number' ? `repeat(${rows}, auto)` : rows,
            gap: length(layout.gap),
            alignItems: layout.align,
            justifyItems: layout.justify,
        };
    }
    return {};
}
export function isFlowLayout(layout) {
    return Boolean(layout && layout.type !== 'anchor');
}
function axisTranslate(center, offset) {
    if (!center)
        return offset ?? '0px';
    if (!offset)
        return '-50%';
    return `calc(${offset} - 50%)`;
}
