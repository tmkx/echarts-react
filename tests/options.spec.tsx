// @vitest-environment happy-dom

import { BarChart, LineChart, Title, Toolbox } from '@fanciers/echarts-react';
import { expect, it, vi } from 'vite-plus/test';
import { a, axes, b, ref, render } from './chart-fixture.js';

it('removes missing series, including empty arrays, omitted props and moved ids', () => {
  const chart = render(<LineChart ref={ref} {...axes} series={[a, b]} />);
  render(<LineChart ref={ref} {...axes} series={[a]} />);
  expect(chart.getOption().series).toMatchObject([{ id: 'a' }]);
  render(<LineChart ref={ref} {...axes} series={[b]} />);
  expect(chart.getOption().series).toMatchObject([{ id: 'b' }]);
  render(<LineChart ref={ref} {...axes} series={[]} />);
  expect(chart.getOption().series).toEqual([]);
  render(<LineChart ref={ref} {...axes} series={[a, b]} />);
  render(<LineChart ref={ref} {...axes} series={b} />);
  expect(chart.getOption().series).toMatchObject([{ id: 'b' }]);
  render(<LineChart ref={ref} {...axes} />);
  expect(chart.getOption().series).toEqual([]);
  expect(ref.current).toBe(chart);
});

it('reconciles child arrays with overlapping baseOption entries without mutating props', () => {
  const x = { id: 'x', text: 'X', textStyle: { color: 'red' } };
  const y = { id: 'y', text: 'Y' };
  const view = (title: (typeof x | typeof y)[]) => (
    <LineChart ref={ref} baseOption={{ ...axes, series: a, title: { id: 'x', textStyle: { fontSize: 24 } } }}>
      <Title title={title} />
    </LineChart>
  );
  const chart = render(view([x, y]));
  expect(chart.getOption().title).toMatchObject([
    { id: 'x', text: 'X', textStyle: { color: 'red', fontSize: 24 } },
    { id: 'y', text: 'Y' },
  ]);
  expect(x.textStyle).toEqual({ color: 'red' });
  render(view([x]));
  expect(chart.getOption().title).toMatchObject([{ id: 'x' }]);
  render(
    <LineChart ref={ref} {...axes} series={a}>
      <Title title={y} />
    </LineChart>,
  );
  expect(chart.getOption().title).toMatchObject([{ id: 'y' }]);
});

it('drops fields contributed by an unmounted child sharing a component id', () => {
  const parent = { id: 'heading', subtext: 'Parent' };
  const view = (show: boolean) => (
    <LineChart ref={ref} {...axes} series={a} title={parent}>
      {show && <Title title={{ id: 'heading', text: 'Child' }} />}
    </LineChart>
  );
  const chart = render(view(true));
  expect(chart.getOption().title).toMatchObject([{ text: 'Child', subtext: 'Parent' }]);
  render(view(false));
  expect(chart.getOption().title).toMatchObject([{ text: '', subtext: 'Parent' }]);
});

it('returns to the base title when a changed media query stops matching', () => {
  const title = { text: 'Default' };
  const view = (maxWidth: number) => (
    <LineChart
      ref={ref}
      {...axes}
      series={a}
      title={title}
      media={[{ query: { maxWidth }, option: { title: { text: 'Small' } } }]}
    >
      <Title />
    </LineChart>
  );
  const chart = render(view(500));
  expect(chart.getOption().title).toMatchObject([{ text: 'Small' }]);
  render(view(400));
  expect(chart.getOption().title).toMatchObject([{ text: 'Default' }]);
});

it('drops nested styles from an unmounted child sharing the parent id', () => {
  const parent = { id: 'x', text: 'Test', textStyle: { fontSize: 20 } };
  const view = (show: boolean) => (
    <LineChart ref={ref} {...axes} series={a} title={parent}>
      {show && <Title title={{ id: 'x', textStyle: { color: 'red' } }} />}
    </LineChart>
  );
  const chart = render(view(true));
  expect(chart.getOption().title).toMatchObject([{ textStyle: { color: 'red', fontSize: 20 } }]);
  render(view(false));
  expect(chart.getOption().title).not.toMatchObject([{ textStyle: { color: 'red' } }]);
});

it('preserves the series type when an update only supplies its id and data', () => {
  const chart = render(<LineChart ref={ref} {...axes} series={{ id: 'a', type: 'line', data: [1, 2] }} />);
  render(<LineChart ref={ref} {...axes} series={{ id: 'a', data: [8, 9] }} />);
  expect(chart.getOption().series).toMatchObject([{ id: 'a', type: 'line', data: [8, 9] }]);
});

it('overlap uses standard ECharts matching', () => {
  const child = [
    { id: 'a', text: 'A' },
    { id: 'b', text: 'B' },
  ];
  const parent = [{ id: 'b', subtext: 'parent' }, { text: 'override' }];
  const chart = render(
    <LineChart ref={ref} {...axes} series={a} title={parent}>
      <Title title={child} />
    </LineChart>,
  );
  expect(chart.getOption().title).toMatchObject([
    { id: 'a', text: 'override' },
    { id: 'b', text: 'B', subtext: 'parent' },
  ]);
});

it('matches numeric and string representations of the same component id', () => {
  const chart = render(
    <LineChart ref={ref} {...axes} series={a} title={{ id: '1', subtext: 'S' }}>
      <Title title={{ id: 1, text: 'T' }} />
    </LineChart>,
  );
  expect(chart.getOption().title).toMatchObject([{ id: '1', text: 'T', subtext: 'S' }]);
});

it.each([true, false])('reserves ids before matching anonymous patches with explicit id first=%s', first => {
  const explicit = { id: first ? 'b' : 'a', data: [10, 11] };
  const anonymous = { data: [20, 21] };
  const patches = first ? [explicit, anonymous] : [anonymous, explicit];
  const view = (series: typeof patches) => (
    <LineChart ref={ref} {...axes} series={series}>
      <Toolbox />
    </LineChart>
  );
  const chart = render(view([a, b]));
  const setOption = vi.spyOn(chart, 'setOption');
  render(view(patches));
  expect(setOption).toHaveBeenCalledWith({ series: patches });
  const expected = [
    { ...a, ...patches[1] },
    { ...b, ...patches[0] },
  ];
  expect(chart.getOption().series).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().series).toMatchObject(expected);
});

it('preserves series types on a named mixed-chart update', () => {
  const chart = render(
    <LineChart
      compose={[BarChart]}
      ref={ref}
      {...axes}
      series={[
        { type: 'line', name: 'A', data: [1, 2], smooth: true },
        { type: 'bar', name: 'B', data: [3, 4] },
      ]}
    >
      <Toolbox />
    </LineChart>,
  );
  render(
    <LineChart
      compose={[BarChart]}
      ref={ref}
      {...axes}
      series={[
        { name: 'B', data: [10, 11] },
        { name: 'A', data: [20, 21] },
      ]}
    >
      <Toolbox />
    </LineChart>,
  );
  const expected = [
    { name: 'A', type: 'line', data: [20, 21], smooth: true },
    { name: 'B', type: 'bar', data: [10, 11] },
  ];
  expect(chart.getOption().series).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().series).toMatchObject(expected);
});

it('does not resend unchanged series patches on unrelated title updates', () => {
  const patch = { id: 'a', data: [5, 6] };
  const view = (series: typeof patch, text: string) => (
    <LineChart ref={ref} {...axes} series={series}>
      <Title title={{ text }} />
    </LineChart>
  );
  const chart = render(view(a, 'before'));
  render(view(patch, 'before'));
  const setOption = vi.spyOn(chart, 'setOption');
  render(view(patch, 'after'));
  expect(setOption).toHaveBeenCalledExactlyOnceWith({ title: { text: 'after' } });
});

it('keeps data associated with its type after a named reorder followed by positional updates', () => {
  const line = { name: 'A', type: 'line' as const, data: [1, 2] };
  const bar = { name: 'B', type: 'bar' as const, data: [3, 4] };
  const view = (series: { type?: 'bar' | 'line'; name?: string; data: number[] }[]) => (
    <LineChart ref={ref} compose={[BarChart]} {...axes} series={series}>
      <Toolbox />
    </LineChart>
  );
  const chart = render(view([line, bar]));
  render(view([bar, line]));
  render(view([{ data: [10, 11] }, { data: [20, 21] }]));
  const expected = expect.arrayContaining([
    expect.objectContaining({ ...line, data: [10, 11] }),
    expect.objectContaining({ ...bar, data: [20, 21] }),
  ]);
  expect(chart.getOption().series).toEqual(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().series).toEqual(expected);
});

it('discards the old series fields when the type changes for an existing id', () => {
  const chart = render(
    <LineChart ref={ref} compose={[BarChart]} {...axes} series={{ ...a, smooth: true }}>
      <Toolbox />
    </LineChart>,
  );
  const bar = { id: 'a', type: 'bar' as const, data: [5, 6] };
  render(
    <LineChart ref={ref} compose={[BarChart]} {...axes} series={bar}>
      <Toolbox />
    </LineChart>,
  );
  expect(chart.getOption().series).toMatchObject([bar]);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().series).toMatchObject([bar]);
  expect(chart.getOption().series).not.toMatchObject([{ smooth: true }]);
});

it('starts a fresh declaration when a keyed child replaces another with the same id', () => {
  const view = (key: string, title: { text?: string; subtext?: string }) => (
    <LineChart ref={ref} {...axes} series={a}>
      <Title key={key} title={{ id: 't', ...title }} />
      <Toolbox />
    </LineChart>
  );
  const chart = render(view('old', { text: 'Previous' }));
  render(view('next', { subtext: 'Current' }));
  const expected = [{ text: '', subtext: 'Current' }];
  expect(chart.getOption().title).toMatchObject(expected);
  chart.dispatchAction({ type: 'restore' });
  expect(chart.getOption().title).toMatchObject(expected);
});
