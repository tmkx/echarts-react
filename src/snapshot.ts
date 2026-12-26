import type { ComponentOption } from './shared.js';

export function components(value: unknown): ComponentOption[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value as ComponentOption];
}

export function componentId(item: ComponentOption | undefined) {
  return item?.id == null ? undefined : String(item.id);
}

// Only reconstruct partial declarations for restore, replacement and remount.
// Reserve explicit ids before matching names, then use leftover positions.
function matchComponents(old: ComponentOption[], incoming: ComponentOption[]) {
  const available = new Set(old.keys());
  const byId = new Map(old.map((item, i) => [componentId(item), i]));
  const matches = incoming.map(item => {
    if (item?.id == null) return;
    const index = byId.get(componentId(item));
    if (index !== undefined && available.delete(index)) return index;
  });

  const byName = new Map<string, number[]>();
  // Push in reverse order so duplicate names are consumed in index order.
  for (let i = old.length - 1; i >= 0; i--) {
    const name = old[i]?.name;
    if (name == null || !available.has(i)) continue;
    const indices = byName.get(String(name)) ?? [];
    indices.push(i);
    byName.set(String(name), indices);
  }
  for (const [i, item] of incoming.entries()) {
    if (!item || item.id != null || item.name == null) continue;
    const index = byName.get(String(item.name))?.pop();
    if (index !== undefined) {
      matches[i] = index;
      available.delete(index);
    }
  }

  const remaining = available.values();
  for (const [i, item] of incoming.entries()) {
    if (!item || item.id != null || matches[i] !== undefined) continue;
    const index = remaining.next().value;
    if (index === undefined) break;
    matches[i] = index;
    available.delete(index);
  }
  return { matches, incremental: available.size === 0 };
}

export function plainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

// Copy only changed branches. Data arrays and other immutable values can be
// shared with React props, even inside nested options such as markLine.
function mergeFields(before: object, patch: object): Record<string, unknown> {
  const result: Record<string, unknown> = { ...before };
  for (const [key, value] of Object.entries(patch)) {
    if (key === '__proto__') continue;
    const previous = result[key];
    result[key] =
      previous !== value && plainObject(previous) && plainObject(value) ? mergeFields(previous, value) : value;
  }
  return result;
}

function mergeAnchors(result: Record<string, unknown>, input: Record<string, unknown>) {
  if (input.left != null && input.left !== 'auto') delete result.right;
  else if (input.right != null && input.right !== 'auto') delete result.left;
  if (input.top != null && input.top !== 'auto') delete result.bottom;
  else if (input.bottom != null && input.bottom !== 'auto') delete result.top;
}

interface GraphicElement extends ComponentOption {
  children?: GraphicElement[];
  parentId?: string | number;
  $action?: 'merge' | 'replace' | 'remove';
}

type GraphicOption = ComponentOption & { elements: GraphicElement[] };

// Graphic accepts a wrapper, a single element, or a list of elements.
function graphicOption(value: unknown): GraphicOption {
  const list = components(value);
  const first = list[0] as GraphicOption | undefined;
  return first?.elements ? first : { elements: list };
}

// ECharts matches across the entire tree, including patches that address a
// nested element directly. Keep parent indices so anonymous groups work too.
function flattenGraphic(elements: GraphicElement[]) {
  const items: GraphicElement[] = [];
  const parents: (number | undefined)[] = [];
  function visit(list: GraphicElement[], parent?: number) {
    for (const element of list) {
      if (!element) continue;
      const { children, ...item } = element;
      parents.push(parent);
      items.push(item);
      if (children) visit(children, items.length - 1);
    }
  }
  visit(elements);
  return { items, parents };
}

function mergeGraphic(before: unknown, input: unknown) {
  const patch = graphicOption(input);
  if (!before) return patch;
  const prior = graphicOption(before);
  if (patch.id != null && componentId(patch) !== componentId(prior)) return patch;

  const { items, parents } = flattenGraphic(prior.elements);
  const next = flattenGraphic(patch.elements);
  const { matches } = matchComponents(items, next.items);
  const removed = new Set<number>();
  const replaced = new Set<number>();
  for (const [i, item] of next.items.entries()) {
    const index = (matches[i] ??= items.length);
    const previous = items[index];
    const parent = next.parents[i];
    if (parent !== undefined) parents[index] = matches[parent];
    const { $action, ...fields } = item;
    if ($action === 'remove') removed.add(index);
    if ($action === 'replace') replaced.add(index);
    if (previous) {
      const { id, type, parentId } = previous;
      const merged = mergeFields($action === 'replace' ? { id, type, parentId } : previous, fields);
      mergeAnchors(merged, fields);
      items[index] = merged;
    } else {
      items[index] = fields;
    }
  }

  // An omitted element survives. Removing or replacing a group discards
  // its old subtree, while newly supplied children belong to the new group.
  const elements: GraphicElement[] = [];
  const updated = replaced.size ? new Set(matches) : undefined;
  const groups = new Map<string, number>();
  for (const [i, item] of items.entries()) {
    if (item.id != null) groups.set(String(item.id), i);
    const parent = item.parentId == null ? parents[i] : groups.get(String(item.parentId));
    if (parent !== undefined && (removed.has(parent) || (replaced.has(parent) && !updated?.has(i)))) removed.add(i);
    if (removed.has(i)) continue;
    // Keep ECharts' flat append order whenever we can reference the group.
    const group = parent === undefined ? undefined : items[parent];
    if (group && group.id == null) (group.children ??= []).push(item);
    else {
      if (group?.id != null) item.parentId = group.id;
      elements.push(item);
    }
  }
  return { ...mergeFields(prior, patch), elements };
}

const visualKeys = ['inRange', 'outOfRange', 'target', 'controller', 'color'];

function mergeComponent(key: string, prior: ComponentOption | undefined, patch: ComponentOption) {
  if (!prior || !patch || prior === patch) return patch;
  if (patch.type != null && prior.type != null && patch.type !== prior.type) return patch;
  const result = mergeFields(prior, patch);
  const input = patch as Record<string, unknown>;

  // ECharts replaces this whole group when any non-empty mapping is supplied.
  if (key === 'visualMap') {
    const supplied = visualKeys.filter(name => input[name] != null && Object.keys(input[name]).length);
    if (supplied.length) {
      for (const name of visualKeys) delete result[name];
      for (const name of supplied) result[name] = input[name];
    }
  }

  // Each end of a DataZoom window can use either axis values or percentages.
  // If both are explicitly supplied, ECharts uses rangeMode to choose.
  if (key === 'dataZoom') {
    for (const percent of ['start', 'end']) {
      const value = percent + 'Value';
      if (input[percent] != null && input[value] == null) delete result[value];
      if (input[value] != null && input[percent] == null) delete result[percent];
    }
  }
  // Content-sized components use a single anchor per axis. A grid, for
  // example, can use both margins to determine its width.
  if (key === 'title' || key === 'toolbox' || key === 'visualMap' || (key === 'legend' && result.type !== 'scroll')) {
    mergeAnchors(result, input);
  }
  return result;
}

export function mergeSnapshot(key: string | undefined, before: unknown, input: unknown) {
  if (key === 'graphic') return mergeGraphic(before, input);
  if (!key) return plainObject(before) && plainObject(input) ? mergeFields(before, input) : input;
  if (!before || typeof input !== 'object') return input;
  const old = components(before);
  const items = components(input);
  if (!old.length || !items.length) return input;
  if (old.length === 1 && items.length === 1) {
    const patch = items[0]!;
    if (patch?.id != null && componentId(old[0]) !== componentId(patch)) return input;
    const value = mergeComponent(key, old[0], patch);
    return Array.isArray(input) ? [value] : value;
  }

  const { matches, incremental } = matchComponents(old, items);
  const result: ComponentOption[] = [];
  let append = old.length;
  for (const [i, item] of items.entries()) {
    const index = matches[i];
    // Normal merges retain existing indices. When items disappear we
    // replace the list and use the order of the surviving declarations.
    const target = incremental ? (index ?? append++) : i;
    result[target] = mergeComponent(key, index === undefined ? undefined : old[index], item);
  }
  return Array.isArray(input) ? result : result[0];
}
