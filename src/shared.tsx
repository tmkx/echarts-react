import * as echarts from 'echarts/core';
import type { SetOptionOpts } from 'echarts/core';
import React from 'react';

export { echarts };

export type EChartsCore = typeof echarts;

export type ChildOptions = Map<object, echarts.EChartsCoreOption>;

export interface ChartContextValue {
  options: ChildOptions;
  onChange?: () => void;
}

export const defaultSetOptionOpt: SetOptionOpts = {
  notMerge: false,
  lazyUpdate: true,
};

export const ChartContext = React.createContext<ChartContextValue | null>(null);

export const useInitialChartContext = () => {
  const [chartContextValue] = React.useState<ChartContextValue>(() => ({
    options: new Map(),
  }));
  return chartContextValue;
};

export const useChartContext = () => {
  const ctx = React.useContext(ChartContext);
  if (process.env.NODE_ENV === 'development' && !ctx)
    throw new Error('The component should render within ChartContext');
  return ctx!;
};

export function useRegister(fn: (echarts: EChartsCore) => void) {
  const isExecuted = React.useRef(false);
  if (isExecuted.current) return;
  isExecuted.current = true;
  fn(echarts);
}

export type EChartExt = Parameters<(typeof echarts)['use']>[0];

export type Simplify<T> = { [K in keyof T]: T[K] } & {};
