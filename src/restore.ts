import { replayOptions, type ChartOptions } from './options.js';
import type { echarts } from './shared.js';

type Chart = echarts.ECharts;

// Keep changes local to this instance and preserve inherited methods on cleanup.
function wrap<K extends 'dispatchAction' | 'off'>(chart: Chart, key: K, method: Chart[K]) {
  const descriptor = Object.getOwnPropertyDescriptor(chart, key);
  chart[key] = method;
  return () => {
    if (chart[key] !== method) return;
    if (descriptor) Object.defineProperty(chart, key, descriptor);
    else Reflect.deleteProperty(chart, key);
  };
}

// Native Restore replays the first setOption. The React declarations may
// have changed since then, independently of transient chart interactions.
export function bindRestore(chart: Chart, getOptions: () => ChartOptions | undefined) {
  const restore = () => {
    const options = getOptions();
    if (options) replayOptions(chart, options, true);
  };
  chart.on('restore', restore);

  // Toolbox actions use ECharts' own dispatcher, so they still need the
  // listener after a consumer clears their handlers with off() or off('restore').
  const off = chart.off.bind(chart);
  const resetOff = wrap(chart, 'off', (event, handler) => {
    const result = off(event, handler);
    if (!event || (!handler && String(event).toLowerCase() === 'restore')) chart.on('restore', restore);
    return result;
  });

  // Silent actions suppress the event entirely.
  const dispatch = chart.dispatchAction.bind(chart);
  const resetDispatch = wrap(chart, 'dispatchAction', (payload, opts) => {
    dispatch(payload, opts);
    if (payload.type === 'restore' && (typeof opts === 'boolean' ? opts : opts?.silent)) restore();
  });

  return () => {
    resetDispatch();
    resetOff();
    off('restore', restore);
  };
}
