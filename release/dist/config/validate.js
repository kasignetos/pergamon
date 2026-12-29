const SCOPE_VISIBILITY = new Set(['page', 'viewport', 'persistent', 'functional']);
const MOUNT = new Set(['eager', 'lazy']);
const UNMOUNT = new Set(['dispose', 'retain']);
const OVERFLOW = new Set(['visible', 'hidden', 'auto', 'clip']);
const LAYOUT_KEYS = new Set([
    'mode', 'anchor', 'offset', 'size', 'width', 'maxWidth',
    'overflow', 'responsive', 'gap', 'wrap', 'columns', 'rows', 'align', 'justify', 'layer', 'order',
]);
const BUILTIN_ELEMENT_TYPES = new Set([
    'container', 'layer', 'canvas', 'content', 'heading', 'text',
    'link', 'button', 'switch', 'checkbox', 'slider', 'hamburger',
]);
const ELEMENT_BASE_KEYS = new Set(['type', 'id', 'scope', 'lifecycle', 'layout', 'appearance', 'motion', 'meta']);
const ELEMENT_FIELDS = {
    container: new Set(['children']),
    layer: new Set(['children']),
    canvas: new Set(['role', 'children']),
    content: new Set(['source']),
    heading: new Set(['text', 'level', 'kicker']),
    text: new Set(['text']),
    link: new Set(['href', 'label', 'variant', 'kicker', 'text', 'metaText', 'active', 'disabled', 'navigate', 'actions']),
    button: new Set(['label', 'variant', 'disabled', 'actions']),
    switch: new Set(['label', 'checked', 'actions']),
    checkbox: new Set(['label', 'checked', 'actions']),
    slider: new Set(['label', 'value', 'min', 'max', 'step', 'actions']),
    hamburger: new Set(['label', 'open', 'actions']),
};
export const DEFAULT_ELEMENT_TYPES = [...BUILTIN_ELEMENT_TYPES];
const ACTIVITIES = {
    link: new Set(['activate']),
    button: new Set(['activate']),
    switch: new Set(['change']),
    checkbox: new Set(['change']),
    slider: new Set(['input', 'change']),
    hamburger: new Set(['toggle']),
};
export function formatPergamonIssues(issues) {
    return issues.map((issue) => `${issue.severity.toUpperCase()} ${issue.code} ${issue.path}: ${issue.message}`).join('\n');
}
export function validatePergamon(config, options = {}) {
    const issues = [];
    const error = (code, path, message) => {
        issues.push({ code, severity: 'error', path, message });
    };
    const warn = (code, path, message) => {
        issues.push({ code, severity: 'warning', path, message });
    };
    if (!isRecord(config)) {
        error('CONFIG_OBJECT', '$', 'entry config must be a JSON object');
        return issues;
    }
    const configObject = config;
    if (configObject.pergamon !== 1)
        error('CONFIG_VERSION', 'pergamon', 'expected pergamon: 1');
    if (configObject.motion !== undefined)
        validateMotion(configObject.motion, 'motion', error, options);
    if (!isRecord(configObject.site) || !isNonEmptyString(configObject.site.title)) {
        error('SITE_TITLE', 'site.title', 'site.title must be a non-empty string');
    }
    if (!isRecord(configObject.sources))
        error('SOURCES_OBJECT', 'sources', 'sources must be an object');
    if (!isRecord(configObject.pages) || Object.keys(configObject.pages).length === 0) {
        error('PAGES_OBJECT', 'pages', 'pages must be a non-empty object');
    }
    if (!isRecord(configObject.routes))
        error('ROUTES_OBJECT', 'routes', 'routes must be an object');
    const providers = new Set(options.providerIds ?? []);
    const checkProvider = (provider, path) => {
        if (providers.size > 0 && !providers.has(provider)) {
            error('PROVIDER_UNKNOWN', path, `provider "${provider}" is not registered`);
        }
    };
    const sources = isRecord(configObject.sources) ? configObject.sources : {};
    for (const [id, source] of Object.entries(sources)) {
        const path = `sources.${id}`;
        if (!isRecord(source)) {
            error('SOURCE_OBJECT', path, 'source must be an object');
            continue;
        }
        if (!isNonEmptyString(source.provider))
            error('SOURCE_PROVIDER', `${path}.provider`, 'must be a provider id');
        else
            checkProvider(source.provider, `${path}.provider`);
        if (!isNonEmptyString(source.path))
            error('SOURCE_PATH', `${path}.path`, 'must be a file path');
    }
    const pages = isRecord(configObject.pages) ? configObject.pages : {};
    for (const [id, page] of Object.entries(pages)) {
        validatePage(page, `pages.${id}`, sources, error, warn, options);
    }
    const routes = isRecord(configObject.routes) ? configObject.routes : {};
    for (const [route, pageId] of Object.entries(routes)) {
        const path = `routes[${JSON.stringify(route)}]`;
        if (!route.startsWith('/'))
            error('ROUTE_PATH', path, 'route must start with "/"');
        if (route.includes('?') || route.includes('#'))
            warn('ROUTE_QUERY', path, 'route should not include query/hash');
        if (!isNonEmptyString(pageId))
            error('ROUTE_PAGE', path, 'route must reference a page id');
        else if (!(pageId in pages))
            error('ROUTE_MISSING_PAGE', path, `page "${pageId}" does not exist`);
    }
    if (Object.keys(routes).length === 0)
        error('ROUTES_EMPTY', 'routes', 'at least one route is required');
    return issues;
}
function validatePage(page, path, sources, error, warn, options) {
    if (!isRecord(page)) {
        error('PAGE_OBJECT', path, 'page must be an object');
        return;
    }
    const pageConfig = page;
    if (options.strict) {
        const allowed = new Set(['title', 'description', 'layout', 'blocks', 'elements', 'nav', 'order', 'motion', 'meta']);
        for (const key of Object.keys(pageConfig))
            if (!allowed.has(key))
                error('PAGE_KEY', `${path}.${key}`, `unknown page key "${key}"`);
    }
    if (!isNonEmptyString(pageConfig.title))
        error('PAGE_TITLE', `${path}.title`, 'must be a non-empty string');
    if (pageConfig.layout !== undefined && typeof pageConfig.layout !== 'string' && !isRecord(pageConfig.layout)) {
        error('PAGE_LAYOUT', `${path}.layout`, 'must be a preset id or object');
    }
    if (pageConfig.motion !== undefined)
        validateMotion(pageConfig.motion, `${path}.motion`, error, options);
    const blocks = pageConfig.blocks;
    const elements = pageConfig.elements;
    if (blocks !== undefined && elements !== undefined) {
        error('PAGE_MIXED', path, 'page cannot define both blocks and elements');
    }
    if (blocks === undefined && elements === undefined) {
        error('PAGE_EMPTY', path, 'page requires blocks or elements');
    }
    if (blocks !== undefined && !Array.isArray(blocks)) {
        error('BLOCKS_ARRAY', `${path}.blocks`, 'blocks must be an array');
    }
    if (Array.isArray(blocks)) {
        blocks.forEach((block, index) => validateBlock(block, `${path}.blocks[${index}]`, sources, error, options));
        if (blocks.length === 0)
            warn('BLOCKS_EMPTY', `${path}.blocks`, 'page has no content blocks');
    }
    if (elements !== undefined && !Array.isArray(elements)) {
        error('ELEMENTS_ARRAY', `${path}.elements`, 'elements must be an array');
    }
    if (Array.isArray(elements)) {
        elements.forEach((element, index) => {
            const elementPath = `${path}.elements[${index}]`;
            validateElement(element, elementPath, sources, error, options);
            if (isRecord(element) && (element.type === 'layer' || (element.type === 'canvas' && element.role === 'layer'))) {
                error('ELEMENT_TOP_LAYER', elementPath, 'top-level page elements cannot be layers; wrap them in a container');
            }
        });
    }
}
function validateBlock(block, path, sources, error, options) {
    if (!isRecord(block)) {
        error('BLOCK_OBJECT', path, 'block must be an object');
        return;
    }
    const content = block.content;
    if (!isNonEmptyString(content))
        error('BLOCK_CONTENT', `${path}.content`, 'must reference a source id');
    else if (!(content in sources))
        error('BLOCK_MISSING_SOURCE', `${path}.content`, `source "${content}" does not exist`);
    validateScope(block.scope, `${path}.scope`, error);
    validateLifecycle(block.lifecycle, `${path}.lifecycle`, error);
    validateLayout(block.layout, `${path}.layout`, error, options);
    if (block.motion !== undefined)
        validateMotion(block.motion, `${path}.motion`, error, options);
}
function validateElement(element, path, sources, error, options) {
    if (!isRecord(element)) {
        error('ELEMENT_OBJECT', path, 'element must be an object');
        return;
    }
    const type = element.type;
    const knownTypes = options.elementTypes ?? [...BUILTIN_ELEMENT_TYPES];
    if (!isNonEmptyString(type)) {
        error('ELEMENT_TYPE', `${path}.type`, 'must be a type id');
    }
    else if (!knownTypes.includes(type)) {
        error('ELEMENT_UNKNOWN', `${path}.type`, `element type "${type}" is not registered; known types: ${knownTypes.join(', ')}`);
    }
    if (element.id !== undefined && !isNonEmptyString(element.id))
        error('ELEMENT_ID', `${path}.id`, 'must be a non-empty string');
    validateScope(element.scope, `${path}.scope`, error);
    validateLifecycle(element.lifecycle, `${path}.lifecycle`, error);
    validateLayout(element.layout, `${path}.layout`, error, options);
    if (element.appearance !== undefined && !isRecord(element.appearance))
        error('ELEMENT_APPEARANCE', `${path}.appearance`, 'must be an object');
    if (element.meta !== undefined && !isRecord(element.meta))
        error('ELEMENT_META', `${path}.meta`, 'must be an object');
    if (element.motion !== undefined)
        validateMotion(element.motion, `${path}.motion`, error, options);
    if (typeof type === 'string' && options.strict && BUILTIN_ELEMENT_TYPES.has(type)) {
        const allowed = new Set([...ELEMENT_BASE_KEYS, ...(ELEMENT_FIELDS[type] ?? [])]);
        for (const key of Object.keys(element)) {
            if (!allowed.has(key))
                error('ELEMENT_KEY', `${path}.${key}`, `unknown key "${key}" for element type "${type}"`);
        }
    }
    if (typeof type === 'string' && BUILTIN_ELEMENT_TYPES.has(type))
        validateElementShape(element, type, path, sources, error);
    if (element.actions !== undefined)
        validateActions(element.actions, `${path}.actions`, type, error, options);
    if (type === 'container' || type === 'layer' || type === 'canvas') {
        if (element.children !== undefined) {
            if (!Array.isArray(element.children))
                error('ELEMENT_CHILDREN', `${path}.children`, 'must be an array');
            else {
                element.children.forEach((child, index) => validateElement(child, `${path}.children[${index}]`, sources, error, options));
                if (type === 'container' && element.children.length === 0) {
                    error('ELEMENT_CONTAINER_EMPTY', `${path}.children`, 'container requires at least one layer child');
                }
                if (type === 'container') {
                    element.children.forEach((child, index) => {
                        if (isRecord(child) && child.type !== 'layer' && !(child.type === 'canvas' && child.role === 'layer')) {
                            error('ELEMENT_CONTAINER_CHILD', `${path}.children[${index}]`, 'container children must be layer/canvas-role-layer elements');
                        }
                    });
                }
            }
        }
        else if (type === 'container') {
            error('ELEMENT_CHILDREN', `${path}.children`, 'container requires children');
        }
    }
    else if (element.children !== undefined) {
        error('ELEMENT_CHILDREN_UNSUPPORTED', `${path}.children`, `element type "${type}" does not accept children`);
    }
}
function validateElementShape(element, type, path, sources, error) {
    const requireString = (key) => {
        if (!isNonEmptyString(element[key]))
            error('ELEMENT_REQUIRED', `${path}.${key}`, `"${key}" must be a non-empty string for ${type}`);
    };
    if (type === 'heading' || type === 'text')
        requireString('text');
    if (type === 'content') {
        if (!isNonEmptyString(element.source))
            error('ELEMENT_REQUIRED', `${path}.source`, 'content requires a source id');
        else if (!(element.source in sources))
            error('ELEMENT_SOURCE', `${path}.source`, `source "${element.source}" does not exist`);
    }
    if (type === 'link') {
        requireString('href');
        requireString('label');
    }
    if (type === 'button' || type === 'switch' || type === 'checkbox' || type === 'slider' || type === 'hamburger')
        requireString('label');
    if (type === 'heading' && element.level !== undefined && (!Number.isInteger(element.level) || element.level < 1 || element.level > 6)) {
        error('ELEMENT_HEADING_LEVEL', `${path}.level`, 'heading level must be an integer 1–6');
    }
    if (type === 'canvas' && element.role !== undefined && !['container', 'layer'].includes(element.role)) {
        error('ELEMENT_CANVAS_ROLE', `${path}.role`, 'canvas role must be container or layer');
    }
    if (type === 'slider') {
        for (const key of ['value', 'min', 'max', 'step']) {
            if (element[key] !== undefined && typeof element[key] !== 'number')
                error('ELEMENT_SLIDER_NUMBER', `${path}.${key}`, 'must be a number');
        }
    }
    if (element.navigate !== undefined && typeof element.navigate !== 'boolean')
        error('ELEMENT_BOOLEAN', `${path}.navigate`, 'must be boolean');
    for (const key of ['active', 'disabled', 'checked', 'open']) {
        if (element[key] !== undefined && typeof element[key] !== 'boolean')
            error('ELEMENT_BOOLEAN', `${path}.${key}`, 'must be boolean');
    }
}
function validateActions(value, path, type, error, options) {
    if (!Array.isArray(value)) {
        error('ACTIONS_ARRAY', path, 'actions must be an array');
        return;
    }
    const activities = ACTIVITIES[type];
    value.forEach((action, index) => {
        const actionPath = `${path}[${index}]`;
        if (!isRecord(action)) {
            error('ACTION_OBJECT', actionPath, 'action must be an object');
            return;
        }
        if (!isNonEmptyString(action.activity))
            error('ACTION_ACTIVITY', `${actionPath}.activity`, 'activity must be a non-empty string');
        else if (activities && !activities.has(action.activity)) {
            error('ACTION_ACTIVITY', `${actionPath}.activity`, `activity "${action.activity}" is not emitted by ${type}; expected ${[...activities].join(' or ')}`);
        }
        if (!isNonEmptyString(action.action))
            error('ACTION_NAME', `${actionPath}.action`, 'action name must be a non-empty string');
        if (options.strict) {
            const allowed = new Set(['activity', 'action', 'params', 'scope']);
            for (const key of Object.keys(action))
                if (!allowed.has(key))
                    error('ACTION_KEY', `${actionPath}.${key}`, `unknown action key "${key}"`);
        }
        if (action.params !== undefined && !isRecord(action.params))
            error('ACTION_PARAMS', `${actionPath}.params`, 'params must be an object');
        if (action.scope !== undefined && !isNonEmptyString(action.scope))
            error('ACTION_SCOPE', `${actionPath}.scope`, 'scope must be a non-empty string');
    });
}
function validateMotion(value, path, error, options) {
    if (!isRecord(value)) {
        error('MOTION_OBJECT', path, 'motion must be an object');
        return;
    }
    const tokens = new Set(options.motionTokens ?? []);
    const profiles = new Set(options.motionProfiles ?? []);
    const checkToken = (token, tokenPath) => {
        if (typeof token !== 'string')
            return;
        if (tokens.size > 0 && !tokens.has(token))
            error('MOTION_UNKNOWN', tokenPath, `unknown motion token "${token}"`);
    };
    if (typeof value.profile === 'string' && profiles.size > 0 && !profiles.has(value.profile)) {
        error('MOTION_PROFILE_UNKNOWN', `${path}.profile`, `unknown motion profile "${value.profile}"`);
    }
    for (const key of ['profile', 'default', 'transition', 'enter', 'exit', 'waiting', 'hint']) {
        if (value[key] !== undefined && !isNonEmptyString(value[key]))
            error('MOTION_TOKEN', `${path}.${key}`, 'must be a non-empty token');
        else if (key !== 'profile')
            checkToken(value[key], `${path}.${key}`);
    }
    if (value.page !== undefined) {
        if (!isRecord(value.page))
            error('MOTION_PAGE', `${path}.page`, 'page must be an object');
        else
            for (const key of ['forward', 'back']) {
                if (value.page[key] !== undefined && !isNonEmptyString(value.page[key]))
                    error('MOTION_TOKEN', `${path}.page.${key}`, 'must be a non-empty token');
                else
                    checkToken(value.page[key], `${path}.page.${key}`);
            }
    }
    if (value.scope !== undefined) {
        if (!isRecord(value.scope))
            error('MOTION_SCOPE', `${path}.scope`, 'scope must be an object');
        else
            for (const key of ['enter', 'exit']) {
                if (value.scope[key] !== undefined && !isNonEmptyString(value.scope[key]))
                    error('MOTION_TOKEN', `${path}.scope.${key}`, 'must be a non-empty token');
                else
                    checkToken(value.scope[key], `${path}.scope.${key}`);
            }
    }
    if (value.states !== undefined) {
        if (!isRecord(value.states))
            error('MOTION_STATES', `${path}.states`, 'states must be an object');
        else
            for (const [state, token] of Object.entries(value.states)) {
                if (!isNonEmptyString(token))
                    error('MOTION_TOKEN', `${path}.states.${state}`, 'must be a non-empty token');
                else
                    checkToken(token, `${path}.states.${state}`);
            }
    }
}
function validateScope(value, path, error) {
    if (value === undefined)
        return;
    if (typeof value === 'string') {
        if (!SCOPE_VISIBILITY.has(value))
            error('SCOPE_VISIBILITY', path, `unknown scope "${value}"`);
        return;
    }
    if (!isRecord(value)) {
        error('SCOPE_OBJECT', path, 'scope must be a string or object');
        return;
    }
    if (value.visibility !== undefined && (typeof value.visibility !== 'string' || !SCOPE_VISIBILITY.has(value.visibility))) {
        error('SCOPE_VISIBILITY', `${path}.visibility`, 'unknown visibility');
    }
    if (value.keepAlive !== undefined && typeof value.keepAlive !== 'boolean')
        error('SCOPE_KEEPALIVE', `${path}.keepAlive`, 'must be boolean');
    if (value.parent !== undefined && typeof value.parent !== 'string')
        error('SCOPE_PARENT', `${path}.parent`, 'must be a string');
}
function validateLifecycle(value, path, error) {
    if (value === undefined)
        return;
    if (!isRecord(value)) {
        error('LIFECYCLE_OBJECT', path, 'lifecycle must be an object');
        return;
    }
    if (value.mount !== undefined && (typeof value.mount !== 'string' || !MOUNT.has(value.mount))) {
        error('LIFECYCLE_MOUNT', `${path}.mount`, 'expected eager or lazy');
    }
    if (value.unmount !== undefined && (typeof value.unmount !== 'string' || !UNMOUNT.has(value.unmount))) {
        error('LIFECYCLE_UNMOUNT', `${path}.unmount`, 'expected dispose or retain');
    }
    if (value.resources !== undefined && (!Array.isArray(value.resources) || value.resources.some((item) => typeof item !== 'string'))) {
        error('LIFECYCLE_RESOURCES', `${path}.resources`, 'must be an array of resource kinds');
    }
}
function validateLayout(value, path, error, options) {
    if (value === undefined)
        return;
    if (!isRecord(value)) {
        error('LAYOUT_OBJECT', path, 'layout must be an object');
        return;
    }
    if (options.strict) {
        for (const key of Object.keys(value)) {
            if (!LAYOUT_KEYS.has(key))
                error('LAYOUT_KEY', `${path}.${key}`, `unknown layout key "${key}"`);
        }
    }
    if (value.mode !== undefined && !['anchor', 'row', 'column', 'grid'].includes(String(value.mode))) {
        error('LAYOUT_MODE', `${path}.mode`, 'expected anchor, row, column or grid');
    }
    if (value.overflow !== undefined && !OVERFLOW.has(String(value.overflow))) {
        error('LAYOUT_OVERFLOW', `${path}.overflow`, 'expected visible, hidden, auto or clip');
    }
    if (value.size !== undefined && !isRecord(value.size))
        error('LAYOUT_SIZE', `${path}.size`, 'must be an object');
    if (value.offset !== undefined && !isRecord(value.offset))
        error('LAYOUT_OFFSET', `${path}.offset`, 'must be an object');
    if (value.responsive !== undefined && !Array.isArray(value.responsive))
        error('LAYOUT_RESPONSIVE', `${path}.responsive`, 'must be an array');
}
function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function isNonEmptyString(value) {
    return typeof value === 'string' && value.length > 0;
}
