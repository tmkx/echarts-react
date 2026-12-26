import { SVGRenderer, echarts } from '@fanciers/echarts-react';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, vi } from 'vite-plus/test';

echarts.use(SVGRenderer);

export const axes = { xAxis: { type: 'category' as const, data: ['A', 'B'] }, yAxis: { type: 'value' as const } };
export const a = { id: 'a', name: 'A', type: 'line' as const, data: [1, 2] };
export const b = { id: 'b', name: 'B', type: 'line' as const, data: [3, 4] };
export const ref = React.createRef<echarts.ECharts>();
export let host: HTMLDivElement;
let root: Root;

export function render(element: React.ReactNode) {
  act(() => root.render(element));
  return ref.current!;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(480);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
