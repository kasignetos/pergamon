/**
 * 三原语 IR（v0.1）。
 *
 * JSON 是唯一 human interface；binary 只是同一份 JSON 的压缩包装。
 * 这里不包含函数、类或 DOM：所有行为通过 type / action / provider id 引用注册表。
 */

export const IR_VERSION = '0.1' as const;

export type NodeKind = 'control' | 'content' | 'canvas';
export type CanvasRole = 'container' | 'layer';

export type AnchorName =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface IROffset {
  x?: number | string;
  y?: number | string;
}

export interface IRSize {
  width?: number | string;
  height?: number | string;
  minWidth?: number | string;
  maxWidth?: number | string;
  minHeight?: number | string;
  maxHeight?: number | string;
  aspect?: number;
}

export interface IRPosition {
  anchor?: AnchorName;
  offset?: IROffset;
  size?: IRSize;
  overflow?: 'visible' | 'hidden' | 'auto' | 'clip';
  /** 只在该图层内部使用；不参与跨图层 z-index。 */
  inset?: number | string;
}

export interface IRAppearance {
  variant?: string;
  tokens?: Record<string, string | number>;
}

export interface IRAria {
  label?: string;
  role?: string;
  description?: string;
}

export interface IRLayout {
  type: string;
  gap?: number | string;
  align?: string;
  justify?: string;
  columns?: number | string;
  rows?: number | string;
  wrap?: boolean;
  [key: string]: unknown;
}

export type IRActionScope = 'self' | 'container' | 'page' | 'environment';

export interface IRActionBinding {
  activity: string;
  action: string;
  params?: Record<string, unknown>;
  scope?: IRActionScope;
}

export interface IRMotionSpec {
  profile?: string;
  default?: string;
  transition?: string;
  states?: Record<string, string>;
  enter?: string;
  exit?: string;
  waiting?: string;
  hint?: string;
  scope?: { enter?: string; exit?: string };
  page?: { forward?: string; back?: string };
}

export interface IRScopeSpec {
  visibility?: 'page' | 'viewport' | 'persistent' | 'functional';
  keepAlive?: boolean;
  parent?: string;
}

export interface IRLifecycleSpec {
  mount?: 'eager' | 'lazy';
  unmount?: 'dispose' | 'retain';
  resources?: string[];
}

export interface IRBase {
  id: string;
  kind: NodeKind;
  position?: IRPosition;
  appearance?: IRAppearance;
  motion?: IRMotionSpec;
  scope?: IRScopeSpec;
  lifecycle?: IRLifecycleSpec;
  meta?: Record<string, unknown>;
}

export interface IRControlNode extends IRBase {
  kind: 'control';
  type: string;
  state?: Record<string, unknown>;
  actions?: IRActionBinding[];
  aria?: IRAria;
}

export interface IRContentNode extends IRBase {
  kind: 'content';
  provider: string;
  body?: unknown;
  role?: string;
  aria?: IRAria;
}

export interface IRCanvasBase extends IRBase {
  kind: 'canvas';
  role: CanvasRole;
  layout?: IRLayout;
}

export interface IRContainerCanvas extends IRCanvasBase {
  role: 'container';
  layers: IRLayerCanvas[];
}

export interface IRLayerCanvas extends IRCanvasBase {
  role: 'layer';
  children: IRChildNode[];
}

export type IRChildNode = IRControlNode | IRContentNode | IRContainerCanvas;
export type IRNode = IRChildNode | IRLayerCanvas;

export interface IRRootControl extends IRControlNode {
  type: 'root';
  canvas: IRContainerCanvas;
}

export interface IRRoute {
  path: string;
  title: string;
  description?: string;
  motion?: IRMotionSpec;
  root: IRRootControl;
}

export interface IRSite {
  irVersion: typeof IR_VERSION;
  id: string;
  title: string;
  theme: string;
  motion?: IRMotionSpec;
  routes: IRRoute[];
  meta?: Record<string, unknown>;
}

export interface IRValidationError {
  path: string;
  message: string;
}

export interface IRValidationResult {
  ok: boolean;
  errors: IRValidationError[];
  value?: IRSite;
}

export function stringifyIR(site: IRSite): string {
  return `${JSON.stringify(site, null, 2)}\n`;
}

export function parseIRJSON(text: string): IRSite {
  const parsed: unknown = JSON.parse(text);
  const result = validateIR(parsed);
  if (!result.ok || !result.value) {
    const detail = result.errors.map((error) => `${error.path}: ${error.message}`).join('; ');
    throw new Error(`Invalid IR: ${detail}`);
  }
  return result.value;
}

export function cloneIR<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function validateIR(input: unknown): IRValidationResult {
  const errors: IRValidationError[] = [];
  const fail = (path: string, message: string): void => {
    errors.push({ path, message });
  };

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail('$', 'IR must be an object');
    return { ok: false, errors };
  }

  const site = input as Partial<IRSite>;
  if (site.irVersion !== IR_VERSION) fail('$.irVersion', `expected ${IR_VERSION}`);
  if (!isNonEmptyString(site.id)) fail('$.id', 'must be a non-empty string');
  if (!isNonEmptyString(site.title)) fail('$.title', 'must be a non-empty string');
  if (!isNonEmptyString(site.theme)) fail('$.theme', 'must be a non-empty string');
  if (!Array.isArray(site.routes) || site.routes.length === 0) {
    fail('$.routes', 'must be a non-empty array');
    return { ok: false, errors };
  }

  const ids = new Set<string>();
  const paths = new Set<string>();
  const checkId = (path: string, id: unknown): void => {
    if (!isNonEmptyString(id)) {
      fail(`${path}.id`, 'must be a non-empty string');
      return;
    }
    if (ids.has(id)) fail(`${path}.id`, `duplicate id "${id}"`);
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
    } else if (paths.has(route.path)) {
      fail(`${routePath}.path`, `duplicate path "${route.path}"`);
    } else {
      paths.add(route.path);
    }
    if (!isNonEmptyString(route.title)) fail(`${routePath}.title`, 'must be a non-empty string');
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
    ? { ok: true, errors, value: site as IRSite }
    : { ok: false, errors };
}

function validateCanvas(
  canvas: IRContainerCanvas,
  path: string,
  checkId: (path: string, id: unknown) => void,
  fail: (path: string, message: string) => void,
  ids: Set<string>,
): void {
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

function validateLayer(
  layer: IRLayerCanvas,
  path: string,
  checkId: (path: string, id: unknown) => void,
  fail: (path: string, message: string) => void,
  ids: Set<string>,
): void {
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
      if (child.role === 'container') validateCanvas(child, childPath, checkId, fail, ids);
      else fail(childPath, 'a layer cannot contain another layer directly');
      return;
    }
    checkId(childPath, child.id);
    if (child.kind === 'control') {
      if (!isNonEmptyString(child.type)) fail(`${childPath}.type`, 'must be a non-empty string');
    } else if (child.kind === 'content') {
      if (!isNonEmptyString(child.provider)) fail(`${childPath}.provider`, 'must be a non-empty string');
    } else {
      fail(`${childPath}.kind`, 'must be control, content or canvas');
    }
    validatePosition(child.position, `${childPath}.position`, fail);
  });
  validatePosition(layer.position, `${path}.position`, fail);
}

function validatePosition(
  position: IRPosition | undefined,
  path: string,
  fail: (path: string, message: string) => void,
): void {
  if (position === undefined) return;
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

const ANCHORS = new Set<AnchorName>([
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

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}
