/**
 * 三原语 IR（v0.1）。
 *
 * JSON 是唯一 human interface；binary 只是同一份 JSON 的压缩包装。
 * 这里不包含函数、类或 DOM：所有行为通过 type / action / provider id 引用注册表。
 */
export const IR_VERSION = '0.1';
export function stringifyIR(site) {
    return `${JSON.stringify(site, null, 2)}\n`;
}
export function parseIRJSON(text) {
    const parsed = JSON.parse(text);
    const result = validateIR(parsed);
    if (!result.ok || !result.value) {
        const detail = result.errors.map((error) => `${error.path}: ${error.message}`).join('; ');
        throw new Error(`Invalid IR: ${detail}`);
    }
    return result.value;
}
export function cloneIR(value) {
    return JSON.parse(JSON.stringify(value));
}
export function validateIR(input) {
    const errors = [];
    const fail = (path, message) => {
        errors.push({ path, message });
    };
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        fail('$', 'IR must be an object');
        return { ok: false, errors };
    }
    const site = input;
    if (site.irVersion !== IR_VERSION)
        fail('$.irVersion', `expected ${IR_VERSION}`);
    if (!isNonEmptyString(site.id))
        fail('$.id', 'must be a non-empty string');
    if (!isNonEmptyString(site.title))
        fail('$.title', 'must be a non-empty string');
    if (!isNonEmptyString(site.theme))
        fail('$.theme', 'must be a non-empty string');
    if (!Array.isArray(site.routes) || site.routes.length === 0) {
        fail('$.routes', 'must be a non-empty array');
        return { ok: false, errors };
    }
    const ids = new Set();
    const paths = new Set();
    const checkId = (path, id) => {
        if (!isNonEmptyString(id)) {
            fail(`${path}.id`, 'must be a non-empty string');
            return;
        }
        if (ids.has(id))
            fail(`${path}.id`, `duplicate id "${id}"`);
        ids.add(id);
    };
    site.routes.forEach((route, routeIndex) => {
        const routePath = `$.routes[${routeIndex}]`;
        if (!route || typeof route !== 'object') {
            fail(routePath, 'must be an object');
            return;
        }
        if (!isNonEmptyString(route.path) || !route.path.startsWith('/')) {
            fail(`${routePath}.path`, 'must start with "/"');
        }
        else if (paths.has(route.path)) {
            fail(`${routePath}.path`, `duplicate path "${route.path}"`);
        }
        else {
            paths.add(route.path);
        }
        if (!isNonEmptyString(route.title))
            fail(`${routePath}.title`, 'must be a non-empty string');
        if (!route.root || route.root.kind !== 'control' || route.root.type !== 'root') {
            fail(`${routePath}.root`, 'must be a root control');
            return;
        }
        checkId(`${routePath}.root`, route.root.id);
        if (!route.root.canvas || route.root.canvas.kind !== 'canvas' || route.root.canvas.role !== 'container') {
            fail(`${routePath}.root.canvas`, 'must be a container canvas');
            return;
        }
        validateCanvas(route.root.canvas, `${routePath}.root.canvas`, checkId, fail, ids);
    });
    return errors.length === 0
        ? { ok: true, errors, value: site }
        : { ok: false, errors };
}
function validateCanvas(canvas, path, checkId, fail, ids) {
    checkId(path, canvas.id);
    if (canvas.kind !== 'canvas' || canvas.role !== 'container') {
        fail(path, 'must be a container canvas');
        return;
    }
    if (!Array.isArray(canvas.layers) || canvas.layers.length === 0) {
        fail(`${path}.layers`, 'must be a non-empty array');
        return;
    }
    canvas.layers.forEach((layer, layerIndex) => {
        const layerPath = `${path}.layers[${layerIndex}]`;
        validateLayer(layer, layerPath, checkId, fail, ids);
    });
}
function validateLayer(layer, path, checkId, fail, ids) {
    if (!layer || layer.kind !== 'canvas' || layer.role !== 'layer') {
        fail(path, 'must be a layer canvas');
        return;
    }
    checkId(path, layer.id);
    if (!Array.isArray(layer.children)) {
        fail(`${path}.children`, 'must be an array');
        return;
    }
    layer.children.forEach((child, childIndex) => {
        const childPath = `${path}.children[${childIndex}]`;
        if (!child || typeof child !== 'object') {
            fail(childPath, 'must be a primitive');
            return;
        }
        if (child.kind === 'canvas') {
            if (child.role === 'container')
                validateCanvas(child, childPath, checkId, fail, ids);
            else
                fail(childPath, 'a layer cannot contain another layer directly');
            return;
        }
        checkId(childPath, child.id);
        if (child.kind === 'control') {
            if (!isNonEmptyString(child.type))
                fail(`${childPath}.type`, 'must be a non-empty string');
        }
        else if (child.kind === 'content') {
            if (!isNonEmptyString(child.provider))
                fail(`${childPath}.provider`, 'must be a non-empty string');
        }
        else {
            fail(`${childPath}.kind`, 'must be control, content or canvas');
        }
        validatePosition(child.position, `${childPath}.position`, fail);
    });
    validatePosition(layer.position, `${path}.position`, fail);
}
function validatePosition(position, path, fail) {
    if (position === undefined)
        return;
    if (!position || typeof position !== 'object') {
        fail(path, 'must be an object');
        return;
    }
    if (position.anchor !== undefined && !ANCHORS.has(position.anchor)) {
        fail(`${path}.anchor`, 'unknown anchor');
    }
    if (position.size !== undefined && (typeof position.size !== 'object' || position.size === null)) {
        fail(`${path}.size`, 'must be an object');
    }
}
const ANCHORS = new Set([
    'top-left',
    'top-center',
    'top-right',
    'center-left',
    'center',
    'center-right',
    'bottom-left',
    'bottom-center',
    'bottom-right',
]);
function isNonEmptyString(value) {
    return typeof value === 'string' && value.length > 0;
}
