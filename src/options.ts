import { echarts } from './shared.js';
import { componentId, components, mergeSnapshot, plainObject } from './snapshot.js';

type Option = echarts.EChartsCoreOption;

// Each React source owns its own declarations. A parent and a child can
// contribute to the same ECharts id without inheriting each other's fields.
interface Declaration {
  owner: object;
  input: unknown;
  snapshot: unknown;
}

export interface ChartOptions {
  base: Option;
  overrides: Option[];
  declarations: Map<string, Declaration[]>;
}

export function sameProps(a: Option, b: Option) {
  if (a === b) return true;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.is(a[key], b[key]));
}

export function composeOption(sources: [object, Option][], previous?: ChartOptions): ChartOptions {
  const base: Option = {};
  const overrides: Option[] = [];
  const declarations = new Map<string, Declaration[]>();
  for (const [owner, source] of sources) {
    const { baseOption, timeline, options, media } = source;
    const fields = baseOption ? { ...baseOption, timeline: baseOption.timeline ?? timeline, options, media } : source;
    let override: Option | undefined;
    for (const [key, input] of Object.entries(fields)) {
      if (input == null) continue;
      let value: unknown = input;
      const component = echarts.ComponentModel.hasClass(key);
      if (component || plainObject(input)) {
        const prior = previous?.declarations.get(key)?.find(entry => entry.owner === owner);
        const entry =
          prior && prior.input === input
            ? prior
            : { owner, input, snapshot: mergeSnapshot(component ? key : undefined, prior?.snapshot, input) };
        const list = declarations.get(key);
        if (list) list.push(entry);
        else declarations.set(key, [entry]);
        value = entry.snapshot;
      }
      // ECharts merges overlapping contributions in declaration order.
      if (Object.hasOwn(base, key) && key !== 'options' && key !== 'media') {
        (override ??= {})[key] = value;
      } else {
        base[key] = value;
      }
    }
    if (override) overrides.push(override);
  }
  return { base, overrides, declarations };
}

export function replayOptions(chart: echarts.ECharts, { base, overrides }: ChartOptions, silent = false) {
  // Defer drawing until the last source has been merged.
  chart.setOption(base, { notMerge: true, lazyUpdate: overrides.length > 0, silent });
  overrides.forEach((option, i) => {
    chart.setOption(option, { lazyUpdate: i < overrides.length - 1, silent });
  });
}

function mergeMode(key: string, before: unknown, after: unknown) {
  // Media rules and timeline frames are applied on top of the active model.
  // Replacing them must first remove the previous frame's contributions.
  if (key === 'media' || key === 'options') return 'reset';
  if (!echarts.ComponentModel.hasClass(key)) return after == null ? 'reset' : 'merge';

  const oldItems = components(before);
  const newItems = components(after);
  if (
    oldItems.length <= newItems.length &&
    oldItems.every((item, i) => componentId(item) === componentId(newItems[i]))
  ) {
    return 'merge';
  }
  // replaceMerge preserves indices for surviving ids and can leave holes.
  const ids = new Set(oldItems.map(componentId));
  const moved = newItems.some(
    (item, i) => item?.id != null && ids.has(componentId(item)) && componentId(item) !== componentId(oldItems[i]),
  );
  return moved ? 'reset' : 'replace';
}

export function updateOption(chart: echarts.ECharts, previous: ChartOptions | undefined, next: ChartOptions) {
  // Rebuild the baseline only if the contributions to a shared key change.
  // A series update should not replay unrelated titles or reset the legend.
  if (
    !previous ||
    previous.overrides.length !== next.overrides.length ||
    next.overrides.some(
      (override, i) =>
        !sameProps(override, previous.overrides[i]!) ||
        Object.keys(override).some(key => previous.base[key] !== next.base[key]),
    )
  ) {
    replayOptions(chart, next);
    return;
  }
  const changed: Option = {};
  const replaceMerge: string[] = [];
  for (const key of new Set([...Object.keys(previous.base), ...Object.keys(next.base)])) {
    const before = previous.base[key];
    const after = next.base[key];
    if (Object.is(before, after)) continue;
    if (after != null) changed[key] = after;
    if (before == null) continue;

    const prior = previous.declarations.get(key)?.[0];
    const current = next.declarations.get(key)?.[0];
    // Replacing a React source must drop fields from the outgoing owner,
    // even when both declarations use the same ECharts component id.
    const mode = prior && current && prior.owner !== current.owner ? 'reset' : mergeMode(key, before, after);
    // ECharts also applies replaceMerge to every active frame/media override.
    if (mode === 'reset' || (mode === 'replace' && (next.base.options?.length || next.base.media?.length))) {
      replayOptions(chart, next);
      return;
    }
    if (mode === 'replace') replaceMerge.push(key);
    // Send only the actual patch on normal updates to preserve interaction state.
    else if (current) changed[key] = current.input;
  }
  if (replaceMerge.length) chart.setOption(changed, { replaceMerge });
  else if (Object.keys(changed).length) chart.setOption(changed);
}
