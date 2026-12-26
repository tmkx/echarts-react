// @vitest-environment happy-dom

import {
  BaseChart,
  DataZoom,
  Graphic,
  Legend,
  LineChart,
  Title,
  Toolbox,
  VisualMap,
  echarts,
} from '@fanciers/echarts-react';
import type { DataZoomComponentOption, GraphicComponentOption } from 'echarts';
import { ToolboxComponent, TooltipComponent } from 'echarts/components';
import { expect, it, vi } from 'vite-plus/test';
import { a, axes, b, ref, render } from './chart-fixture.js';

const restoreToolbox = { feature: { restore: {} } };

it.each([true, false])('restores the latest props after interaction with toolbox=%s', toolbox => {
  echarts.use(ToolboxComponent);
  const legend = {};
  const view = (className: string, series: (typeof a)[]) => (
    <LineChart ref={ref} className={className} {...axes} series={series}>
      <Legend legend={legend} />
      {toolbox && <Toolbox toolbox={restoreToolbox} />}
    </LineChart>
  );
  const series = [a, b];
  const chart = render(view('before', series));
  chart.dispatchAction({ type: 'legendUnSelect', name: 'B' });
  const setOption = vi.spyOn(chart, 'setOption');
  render(view('after', series));
  expect(setOption).not.toHaveBeenCalled();
  render(view('after', [a, { ...b, data: [8, 9] }]));
  expect(setOption).toHaveBeenCalledTimes(1);
  expect(chart.getOption().legend).toMatchObject([{ selected: { B: false } }]);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().legend).not.toMatchObject([{ selected: { B: false } }]);
  expect(chart.getOption().series).toMatchObject([a, { ...b, data: [8, 9] }]);
});

it.each(['dispatchAction', 'off'] as const)('returns %s to the ECharts prototype on unmount', method => {
  const chart = render(<LineChart ref={ref} {...axes} series={a} />);
  const original = Object.getPrototypeOf(chart)[method];
  expect(Object.hasOwn(chart, method)).toBe(true);
  render(null);
  expect(Object.hasOwn(chart, method)).toBe(false);
  expect(chart).toHaveProperty(method, original);
});

it('keeps surviving series when a matching media rule only overrides the title', () => {
  const media = [{ query: { maxWidth: 500 }, option: { title: { text: 'Small' } } }];
  const view = (series: (typeof a)[], responsive: boolean) => (
    <LineChart ref={ref} {...axes} series={series} media={responsive ? media : []}>
      <Title title={{ text: 'Default' }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>
  );
  const chart = render(view([a, b], true));
  render(view([a], true));
  expect(chart.getOption().series).toMatchObject([a]);
  expect(chart.getOption().title).toMatchObject([{ text: 'Small' }]);
  render(view([a], false));
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().series).toMatchObject([a]);
  expect(chart.getOption().title).toMatchObject([{ text: 'Default' }]);
});

it('restores the latest data even when events are silenced', () => {
  const view = (data: number[]) => (
    <LineChart ref={ref} {...axes} series={{ id: 'a', type: 'line', data }}>
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>
  );
  const chart = render(view([1, 2]));
  render(view([8, 9]));
  chart.dispatchAction({ type: 'restore' }, { silent: true });
  expect(chart.getOption().series).toMatchObject([{ data: [8, 9] }]);
});

it('retains a partial series update across an extension change and silent restore', () => {
  const extra = vi.fn();
  const first = render(
    <LineChart ref={ref} {...axes} series={[a, b]}>
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  const chart = render(
    <LineChart ref={ref} {...axes} use={extra} series={{ id: 'b', data: [9, 10] }}>
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  expect(first.isDisposed()).toBe(true);
  expect(chart.getOption().series).toMatchObject([{ ...b, data: [9, 10] }]);
  const onRestore = vi.fn();
  chart.on('restore', onRestore);
  chart.setOption({ series: { id: 'b', data: [40, 50] } });
  chart.dispatchAction({ type: 'restore' }, true);
  expect(chart.getOption().series).toMatchObject([{ ...b, data: [9, 10] }]);
  expect(onRestore).not.toHaveBeenCalled();
});

it('preserves legend interactions on data updates with overlapping title sources', () => {
  const parent = { id: 'heading', text: 'Sales' };
  const child = { id: 'heading', subtext: '2026' };
  const legend = {};
  const view = (data: number[]) => (
    <LineChart ref={ref} {...axes} title={parent} series={[a, { ...b, data }]}>
      <Title title={child} />
      <Legend legend={legend} />
    </LineChart>
  );
  const chart = render(view([3, 4]));
  chart.dispatchAction({ type: 'legendUnSelect', name: 'B' });
  const setOption = vi.spyOn(chart, 'setOption');
  render(view([7, 8]));
  expect(chart.getOption().legend).toMatchObject([{ selected: { B: false } }]);
  expect(setOption).toHaveBeenCalledTimes(1);
});

it.each([false, true])('keeps data and nested styles when the patch repeats the series type=%s', repeatType => {
  const chart = render(
    <LineChart ref={ref} {...axes} series={{ ...a, lineStyle: { color: 'red', width: 2 } }}>
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  const patch = { id: 'a', ...(repeatType && { type: 'line' as const }), lineStyle: { width: 6 } };
  render(
    <LineChart ref={ref} {...axes} series={patch}>
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  const expected = [{ ...a, lineStyle: { color: 'red', width: 6 } }];
  expect(chart.getOption().series).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().series).toMatchObject(expected);
});

it('retains existing title text when only the title style changes', () => {
  const chart = render(
    <LineChart ref={ref} {...axes} series={a}>
      <Title title={{ id: 't', text: 'Sales' }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  render(
    <LineChart ref={ref} {...axes} series={a}>
      <Title title={{ id: 't', textStyle: { color: 'blue' } }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  const expected = [{ text: 'Sales', textStyle: { color: 'blue' } }];
  expect(chart.getOption().title).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().title).toMatchObject(expected);
});

it.each(['restore', 'RESTORE', undefined])('retains the latest data after off(%s)', event => {
  const view = (data: number[]) => (
    <LineChart ref={ref} {...axes} series={{ ...a, data }}>
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>
  );
  const chart = render(view([1, 2]));
  render(view([7, 8]));
  const callback = vi.fn();
  chart.on('restore', callback);
  if (event) chart.off(event);
  else chart.off();
  const setOption = vi.spyOn(chart, 'setOption');
  const nextListener = vi.fn();
  chart.on('restore', nextListener);
  chart.dispatchAction({ type: 'restore' });
  expect(nextListener).toHaveBeenCalledOnce();
  expect(setOption).toHaveBeenCalledOnce();
  expect(callback).not.toHaveBeenCalled();
  expect(chart.getOption().series).toMatchObject([{ data: [7, 8] }]);
});

// Normal updates, toolbox Restore and extension-driven remounts must agree.
function replay(action: string, remount: () => echarts.ECharts) {
  const chart = ref.current!;
  if (action === 'restore') {
    chart.dispatchAction({ type: 'restore' });
    return chart.getOption();
  }
  const next = remount();
  expect(chart.isDisposed()).toBe(true);
  expect(next).not.toBe(chart);
  return next.getOption();
}

function zoomView(range: DataZoomComponentOption, extra = false) {
  return (
    <LineChart
      ref={ref}
      use={extra ? [TooltipComponent] : []}
      xAxis={{ type: 'category', data: ['A', 'B', 'C', 'D', 'E'] }}
      yAxis={{ type: 'value' }}
      series={{ type: 'line', data: [2, 4, 6, 8, 10] }}
    >
      <DataZoom dataZoom={{ type: 'inside', id: 'z', ...range }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>
  );
}

it.each(['restore', 'remount'])('retains a new axis range after %s', action => {
  const values = { startValue: 1, endValue: 3 };
  const chart = render(zoomView({ start: 0, end: 100 }));
  render(zoomView(values));
  expect(chart.getOption().dataZoom).toMatchObject([values]);
  expect(replay(action, () => render(zoomView(values, true))).dataZoom).toMatchObject([values]);
});

it.each(['restore', 'remount'])('keeps the updated title anchors and both grid margins after %s', action => {
  const view = (pos: { left?: number; right?: number; top?: number; bottom?: number }, extra = false) => (
    <LineChart
      ref={ref}
      use={extra ? [TooltipComponent] : []}
      {...axes}
      series={a}
      grid={pos.left != null ? { left: 20 } : { right: 30 }}
    >
      <Title title={{ id: 't', text: 'Sales', ...pos }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>
  );
  const chart = render(view({ left: 20, top: 10 }));
  const position = { right: 30, bottom: 20 };
  render(view(position));
  const expected = { title: [{ left: null, top: null, ...position }], grid: [{ left: 20, right: 30 }] };
  expect(chart.getOption()).toMatchObject(expected);
  expect(replay(action, () => render(view(position, true)))).toMatchObject(expected);
});

it.each(['restore', 'remount'])('keeps global textStyle after %s', action => {
  const view = (textStyle: { color?: string; fontSize?: number }, extra = false) => (
    <LineChart ref={ref} use={extra ? [TooltipComponent] : []} {...axes} series={a} textStyle={textStyle}>
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>
  );
  const chart = render(view({ color: 'red' }));
  render(view({ fontSize: 20 }));
  const expected = { color: 'red', fontSize: 20 };
  expect(chart.getOption().textStyle).toMatchObject(expected);
  expect(replay(action, () => render(view({ fontSize: 20 }, true))).textStyle).toMatchObject(expected);
});

it('merges each zoom endpoint independently and keeps explicit rangeMode choices', () => {
  const chart = render(zoomView({ start: 0, endValue: 4 }));
  render(zoomView({ startValue: 1 }));
  render(zoomView({ end: 75 }));
  const expected = [{ startValue: 1, endValue: 3 }];
  expect(chart.getOption().dataZoom).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().dataZoom).toMatchObject(expected);
  render(zoomView({ startValue: 2, start: 0, endValue: 2, end: 100, rangeMode: ['value', 'percent'] }));
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().dataZoom).toMatchObject([{ startValue: 2, endValue: 4 }]);
});

function graphicView(graphic: GraphicComponentOption | GraphicComponentOption[], extra = false) {
  return (
    <BaseChart ref={ref} use={extra ? [TooltipComponent] : []}>
      <Graphic graphic={graphic} />
      <Toolbox toolbox={restoreToolbox} />
    </BaseChart>
  );
}

it.each(['restore', 'remount'])('retains the type and style of a graphic patched by id after %s', action => {
  const initial = { elements: [{ id: 'summary', type: 'text' as const, style: { text: 'A', fill: 'red' } }] };
  const patch = { elements: [{ id: 'summary', style: { text: 'B' } }] };
  const chart = render(graphicView(initial));
  render(graphicView(patch));
  const expected = [{ elements: [{ id: 'summary', type: 'text', style: { text: 'B', fill: 'red' } }] }];
  expect(chart.getOption().graphic).toMatchObject(expected);
  expect(replay(action, () => render(graphicView(patch, true))).graphic).toMatchObject(expected);
});

it('keeps graphic elements when dropping an unrelated global option without a toolbox', () => {
  const patch = { elements: [{ id: 'summary', style: { text: 'B' } }] };
  const chart = render(
    <BaseChart ref={ref} animation={false}>
      <Graphic graphic={{ elements: [{ id: 'summary', type: 'text', style: { text: 'A', fill: 'red' } }] }} />
    </BaseChart>,
  );
  render(
    <BaseChart ref={ref} animation={false}>
      <Graphic graphic={patch} />
    </BaseChart>,
  );
  render(
    <BaseChart ref={ref}>
      <Graphic graphic={patch} />
    </BaseChart>,
  );
  expect(chart.getOption().graphic).toMatchObject([
    { elements: [{ id: 'summary', type: 'text', style: { text: 'B', fill: 'red' } }] },
  ]);
});

it.each(['restore', 'remount'])('keeps both graphics after updating one fill and %s', action => {
  const initial = {
    elements: [
      { id: 'box', type: 'rect' as const, shape: { x: 10, y: 10, width: 60, height: 30 }, style: { fill: 'red' } },
      { id: 'caption', type: 'text' as const, style: { text: 'Sales', x: 10, y: 60 } },
    ],
  };
  const update = { elements: [{ id: 'box', type: 'rect' as const, style: { fill: 'blue' } }] };
  const chart = render(graphicView(initial));
  render(graphicView(update));
  const expected = [
    {
      elements: [
        { id: 'box', shape: { width: 60, height: 30 }, style: { fill: 'blue' } },
        { id: 'caption', style: { text: 'Sales' } },
      ],
    },
  ];
  expect(chart.getOption().graphic).toMatchObject(expected);
  expect(replay(action, () => render(graphicView(update, true))).graphic).toMatchObject(expected);
});

it('matches nested graphics by id across shorthand updates without mutating props', () => {
  const group: GraphicComponentOption = {
    type: 'group',
    id: 'panel',
    children: [
      { id: 'label', type: 'text', left: 3, style: { text: 'A', fill: 'red' } },
      { id: 'old', type: 'rect', shape: { width: 10, height: 10 } },
    ],
  };
  const original = structuredClone(group);
  const chart = render(graphicView(group));
  render(graphicView({ id: 'label', right: 5, style: { text: 'B' } }));
  render(
    graphicView([
      { id: 'old', $action: 'remove' },
      { id: 'new', type: 'circle', shape: { r: 4 } },
    ]),
  );
  const expected = [
    {
      elements: [
        { id: 'panel', type: 'group' },
        { id: 'label', parentId: 'panel', type: 'text', right: 5, style: { text: 'B', fill: 'red' } },
        { id: 'new', type: 'circle', shape: { r: 4 } },
      ],
    },
  ];
  expect(chart.getOption().graphic).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().graphic).toMatchObject(expected);
  expect(chart.getOption().graphic).not.toMatchObject([{ elements: [{}, { left: 3 }, {}] }]);
  expect(group).toEqual(original);
});

it('keeps only the type and parent when replacing a nested graphic without a type', () => {
  const chart = render(
    graphicView({
      type: 'group',
      id: 'g',
      children: [{ id: 'text', type: 'text', style: { text: 'old', fill: 'red' } }],
    }),
  );
  render(graphicView({ id: 'text', $action: 'replace', style: { text: 'fresh' } }));
  const expected = [{ elements: [{ id: 'g' }, { id: 'text', parentId: 'g', type: 'text', style: { text: 'fresh' } }] }];
  expect(chart.getOption().graphic).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().graphic).toMatchObject(expected);
  expect(chart.getOption().graphic).not.toMatchObject([{ elements: [{}, { style: { fill: 'red' } }] }]);
});

it('preserves the flat element order when a group gains a child', () => {
  const chart = render(
    graphicView([
      { type: 'group', id: 'g', children: [{ id: 'first', type: 'text' }] },
      { id: 'sibling', type: 'rect' },
    ]),
  );
  render(graphicView({ id: 'g', children: [{ id: 'last', type: 'circle' }] }));
  const expected = [{ elements: [{ id: 'g' }, { id: 'first' }, { id: 'sibling' }, { id: 'last', parentId: 'g' }] }];
  expect(chart.getOption().graphic).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().graphic).toMatchObject(expected);
});

it.each(['remove', 'replace'] as const)('drops old descendants of a graphic group on %s', action => {
  const chart = render(
    graphicView([
      { type: 'group', id: 'g', children: [{ id: 'inside', type: 'circle', shape: { r: 4 } }] },
      { id: 'flat', type: 'text', parentId: 'g', style: { text: 'child' } },
      { id: 'keep', type: 'text', style: { text: 'sibling' } },
    ]),
  );
  const patch =
    action === 'remove'
      ? { id: 'g', $action: action }
      : { id: 'g', $action: action, type: 'group' as const, children: [{ id: 'next', type: 'rect' as const }] };
  render(graphicView(patch));
  chart.dispatchAction({ type: 'restore' });
  const elements =
    action === 'remove' ? [{ id: 'keep' }] : [{ id: 'g' }, { id: 'keep' }, { id: 'next', parentId: 'g' }];
  expect(chart.getOption().graphic).toMatchObject([{ elements }]);
});

it.each(['restore', 'remount'])('drops the previous visualMap color when switching to opacity after %s', action => {
  const view = (inRange: { color?: string[]; opacity?: number[] }, extra = false) => (
    <LineChart ref={ref} use={extra ? [TooltipComponent] : []} animation={false} {...axes} series={a}>
      <VisualMap visualMap={{ min: 0, max: 10, type: 'continuous', inRange }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>
  );
  const chart = render(view({ color: ['red', 'blue'] }));
  const color = (c: typeof chart) => c.getVisual({ seriesIndex: 0, dataIndex: 0 }, 'color');
  const first = color(chart);
  const opacity = { opacity: [0.1, 0.9] };
  render(view(opacity));
  const live = color(chart);
  expect(live).not.toEqual(first);
  replay(action, () => render(view(opacity, true)));
  expect(color(ref.current!)).toEqual(live);
});

it('replaces the visualMap mapping group together and keeps it on unrelated updates', () => {
  const chart = render(
    <LineChart ref={ref} {...axes} series={a}>
      <VisualMap
        visualMap={{
          type: 'continuous',
          min: 0,
          max: 10,
          inRange: { color: ['red', 'blue'] },
          outOfRange: { color: ['green'] },
        }}
      />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  const target = { inRange: { opacity: [0.2, 1] } };
  const controller = { inRange: { color: ['black', 'white'] } };
  render(
    <LineChart ref={ref} {...axes} series={a}>
      <VisualMap visualMap={{ type: 'continuous', target, controller }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  render(
    <LineChart ref={ref} {...axes} series={a}>
      <VisualMap visualMap={{ type: 'continuous', left: 8 }} />
      <Toolbox toolbox={restoreToolbox} />
    </LineChart>,
  );
  const expected = [{ target, controller, left: 8, min: 0, max: 10 }];
  expect(chart.getOption().visualMap).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  const restored = chart.getOption().visualMap;
  expect(restored).toMatchObject(expected);
  expect(restored).not.toMatchObject([{ outOfRange: { color: ['green'] } }]);
  expect(restored).not.toMatchObject([{ inRange: { color: ['red', 'blue'] } }]);
});
