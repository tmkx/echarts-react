import * as echarts from 'echarts/core';
import React from 'react';

export { echarts };

export type EChartExt = Parameters<typeof echarts.use>[0];
export type ComponentOption = echarts.ComponentModel['option'];
export type Simplify<T> = { [K in keyof T]: T[K] } & {};

export interface ChartContextValue {
  options: Map<object, echarts.EChartsCoreOption>;
  extensions: WeakSet<object>;
  needsInit?: boolean;
  onChange?: () => void;
}

export const ChartContext = React.createContext<ChartContextValue | null>(null);

export function useChartContext() {
  const ctx = React.useContext(ChartContext);
  if (!ctx) throw new Error('The component should render within ChartContext');
  return ctx;
}

// ECharts captures processors, visuals and action listeners at init. Components
// that only need the next setOption can join an existing instance.
export function register(ctx: ChartContextValue | null, ext: EChartExt, mode?: 'live') {
  for (const item of Array.isArray(ext) ? ext : [ext]) {
    if (ctx?.extensions.has(item)) continue;
    echarts.use(item);
    if (!ctx) continue;
    ctx.extensions.add(item);
    if (mode !== 'live') {
      ctx.needsInit = true;
      ctx.onChange?.();
    }
  }
}
