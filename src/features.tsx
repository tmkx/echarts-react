import { AxisBreak as EChartAxisBreak } from 'echarts/features';
import React from 'react';
import { ChartContext, register } from './shared.js';

export function AxisBreak() {
  const ctx = React.useContext(ChartContext);
  React.useLayoutEffect(() => register(ctx, EChartAxisBreak), [ctx]);
  return null;
}
