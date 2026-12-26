// @vitest-environment happy-dom

import {
  BarChart,
  DataZoom,
  HeatmapChart,
  Legend,
  LineChart,
  Title,
  VisualMap,
  echarts,
} from '@fanciers/echarts-react';
import { GridComponent, DataZoomComponent, TitleComponent } from 'echarts/components';
import React, { act } from 'react';
import { expect, it, vi } from 'vite-plus/test';
import { a, axes, b, host, ref, render } from './chart-fixture.js';

it('renders a standalone Cartesian heatmap', () => {
  expect(HeatmapChart.ext).toContain(GridComponent);
  const chart = render(
    <HeatmapChart
      ref={ref}
      xAxis={{ type: 'category', data: ['X'] }}
      yAxis={{ type: 'category', data: ['Y'] }}
      series={{ type: 'heatmap', data: [[0, 0, 1]] }}
    >
      <VisualMap visualMap={{ min: 0, max: 1 }} />
    </HeatmapChart>,
  );
  expect(chart.getOption().series).toMatchObject([{ type: 'heatmap' }]);
});

it('installs new compose and use entries and reuses the instance for equivalent lists', () => {
  const initial = render(<LineChart ref={ref} {...axes} series={a} />);
  const mixed = () => <LineChart ref={ref} {...axes} compose={[BarChart]} series={[a, { ...b, type: 'bar' }]} />;
  const chart = render(mixed());
  expect(initial.isDisposed()).toBe(true);
  expect(chart.getOption().series).toMatchObject([{ type: 'line' }, { type: 'bar' }]);
  expect(render(mixed())).toBe(chart);

  const install = vi.fn();
  const line = () => <LineChart ref={ref} {...axes} use={[install]} series={a} />;
  const extended = render(line());
  expect(chart.isDisposed()).toBe(true);
  expect(render(line())).toBe(extended);
  expect(install).toHaveBeenCalledTimes(1);
});

it('supports a child-only commit that adds a processor after init', async () => {
  function ToggleZoom() {
    const [show, setShow] = React.useState(false);
    return (
      <>
        <button onClick={() => setShow(!show)}>Toggle zoom</button>
        {show && <DataZoom dataZoom={{ type: 'inside', start: 20, end: 80 }} />}
      </>
    );
  }

  const first = render(
    <LineChart ref={ref} {...axes} series={a}>
      <ToggleZoom />
    </LineChart>,
  );
  const toggle = () => act(async () => host.querySelector('button')!.click());
  await toggle();
  const chart = ref.current!;
  expect(first.isDisposed()).toBe(true);
  expect(chart.getOption().dataZoom).toMatchObject([{ type: 'inside' }]);
  await toggle();
  expect(chart.getOption().dataZoom).toEqual([]);
  await toggle();
  expect(ref.current).toBe(chart);
  expect(chart.getOption().dataZoom).toHaveLength(1);
});

it('does not loop when a state setter receives the chart and use is inline', () => {
  const install = vi.fn();
  function App() {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    return (
      <>
        <div>{chart?.id}</div>
        <LineChart ref={save} {...axes} use={() => install()} series={a} />
      </>
    );
  }
  render(<App />);
  expect(host.firstElementChild?.textContent).toBeTruthy();
  expect(install).toHaveBeenCalledTimes(1);
});

it('replaces a use installer with another one in the same position', () => {
  const initial = vi.fn();
  const replacement = vi.fn();
  const first = render(<LineChart ref={ref} {...axes} use={initial} series={a} />);
  const second = render(<LineChart ref={ref} {...axes} use={replacement} series={a} />);
  expect(initial).toHaveBeenCalledTimes(1);
  expect(replacement).toHaveBeenCalledTimes(1);
  expect(first.isDisposed()).toBe(true);
  expect(render(<LineChart ref={ref} {...axes} use={replacement} series={a} />)).toBe(second);
});

it('installs modules added by a callback ref without remounting indefinitely', () => {
  const initial = vi.fn();
  const extra = vi.fn();
  function App() {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    return <LineChart ref={save} {...axes} use={chart ? [extra, initial] : [initial]} series={a} />;
  }
  render(<App />);
  expect(initial).toHaveBeenCalledTimes(1);
  expect(extra).toHaveBeenCalledTimes(1);
});

it('accepts a single installer added by a callback ref', () => {
  const extra = vi.fn();
  function App() {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    return <LineChart ref={save} {...axes} {...(chart && { use: extra })} series={a} />;
  }
  render(<App />);
  expect(extra).toHaveBeenCalledTimes(1);
});

it('handles a module swap with unchanged options after StrictMode ref replay', () => {
  const initial = vi.fn();
  const replacement = vi.fn();
  function App() {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    return <LineChart ref={save} {...axes} use={chart ? [replacement] : [initial]} series={a} />;
  }
  render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  expect(initial).toHaveBeenCalledTimes(1);
  expect(replacement).toHaveBeenCalledTimes(1);
});

it('registers a same-length replacement requested by the initial callback ref', () => {
  const zoom = vi.fn(() => echarts.use(DataZoomComponent));
  function App() {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    return (
      <LineChart
        ref={save}
        {...axes}
        series={a}
        use={chart ? [zoom] : [TitleComponent]}
        {...(chart ? { dataZoom: { type: 'inside' } } : {})}
      />
    );
  }
  render(<App />);
  expect(zoom).toHaveBeenCalledTimes(1);
  const current = echarts.getInstanceByDom(host.firstElementChild as HTMLDivElement);
  expect(current!.getOption().dataZoom).toMatchObject([{ type: 'inside' }]);
});

it('keeps data across a later extension change after repeating the same series type', () => {
  const chart = render(<LineChart ref={ref} {...axes} series={a} />);
  const patch = { id: 'a', type: 'line' as const, lineStyle: { width: 5 } };
  render(<LineChart ref={ref} {...axes} series={patch} />);
  expect(chart.getOption().series).toMatchObject([{ ...a, ...patch }]);
  const next = render(<LineChart ref={ref} {...axes} use={TitleComponent} series={patch} />);
  expect(chart.isDisposed()).toBe(true);
  expect(next.getOption().series).toMatchObject([{ ...a, ...patch }]);
});

it('installs a second stable extension declared in a layout effect after the ref changes', () => {
  const zoom = vi.fn(() => echarts.use(DataZoomComponent));
  function App() {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    const [ready, setReady] = React.useState(false);
    React.useLayoutEffect(() => {
      if (chart) setReady(true);
    }, [chart]);
    return (
      <LineChart
        ref={save}
        {...axes}
        series={a}
        use={ready ? [TitleComponent, zoom] : chart ? [TitleComponent] : []}
        {...(ready ? { dataZoom: { type: 'inside', start: 20, end: 80 } } : {})}
      />
    );
  }
  render(<App />);
  const chart = echarts.getInstanceByDom(host.firstElementChild as HTMLDivElement)!;
  expect(zoom).toHaveBeenCalledOnce();
  expect(chart.getOption().dataZoom).toMatchObject([{ type: 'inside' }]);
});

it('registers additional modules requested by successive ref notifications', () => {
  const first = vi.fn();
  const second = vi.fn();
  function App() {
    const [step, setStep] = React.useState(0);
    const onChart = React.useCallback((chart: echarts.ECharts | null) => {
      if (chart) setStep(value => Math.min(value + 1, 2));
    }, []);
    return (
      <LineChart ref={onChart} {...axes} series={a} use={step === 2 ? [second, first] : step === 1 ? [first] : []} />
    );
  }
  render(<App />);
  expect(first).toHaveBeenCalledOnce();
  expect(second).toHaveBeenCalledOnce();
});

it('bounds synchronous restarts for inline modules and accepts later updates', async () => {
  const install = vi.fn();
  const next = vi.fn();
  function App({ stable }: { stable: boolean }) {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    return (
      <>
        <span>{chart?.id}</span>
        <LineChart ref={save} {...axes} series={a} use={stable ? [next] : [() => install()]} />
      </>
    );
  }
  render(<App stable={false} />);
  const chart = echarts.getInstanceByDom(host.lastElementChild as HTMLDivElement)!;
  expect(host.firstElementChild?.textContent).toBe(chart.id);
  const calls = install.mock.calls.length;
  expect(calls).toBeGreaterThan(0);
  expect(calls).toBeLessThanOrEqual(5);
  await act(async () => {
    await Promise.resolve();
  });
  expect(install).toHaveBeenCalledTimes(calls);
  render(<App stable />);
  expect(chart.isDisposed()).toBe(true);
  expect(next).toHaveBeenCalledOnce();
  expect(install).toHaveBeenCalledTimes(calls);
});

it('caps repeated ref updates until an installer settles, then allows new swaps', async () => {
  const seen: echarts.ECharts[] = [];
  const install = vi.fn();
  const stable = vi.fn();
  const swaps: number[] = [];
  const modules = Array.from({ length: 5 }, (_, i) => () => {
    swaps.push(i);
  });
  function App({ step }: { step: number }) {
    const [chart, save] = React.useState<echarts.ECharts | null>(null);
    const publish = React.useCallback((current: echarts.ECharts | null) => {
      if (current) seen.push(current);
      save(current);
    }, []);
    const installer = step < 4 ? () => install() : step === 4 ? stable : modules[Math.min(4, swaps.length)]!;
    return (
      <>
        <span>{chart?.id}</span>
        <LineChart ref={publish} {...axes} series={a} use={[installer]} />
      </>
    );
  }
  for (let step = 0; step < 5; step++) {
    const before = seen.length;
    await act(async () => render(<App step={step} />));
    expect(host.firstElementChild?.textContent).toBe(seen.at(-1)?.id);
    expect(seen.length - before).toBeLessThanOrEqual(step === 0 ? 5 : 1);
  }
  expect(install.mock.calls.length).toBeLessThanOrEqual(8);
  expect(stable).toHaveBeenCalledOnce();
  render(<App step={5} />);
  expect(swaps).toEqual([0, 1, 2, 3, 4]);
});

it('installs all stable modules from consecutive same-length swaps requested by a callback ref', () => {
  const first = vi.fn();
  const second = vi.fn();
  const third = vi.fn();
  function App() {
    const [step, set] = React.useState(0);
    const onRef = React.useCallback((c: echarts.ECharts | null) => {
      if (c) set(x => Math.min(2, x + 1));
    }, []);
    return <LineChart ref={onRef} {...axes} series={a} use={step === 2 ? [third] : step === 1 ? [second] : [first]} />;
  }
  render(<App />);
  expect(first).toHaveBeenCalledOnce();
  expect(second).toHaveBeenCalledOnce();
  expect(third).toHaveBeenCalledOnce();
});

it('accepts stable anonymous installers from a factory during successive ref updates', () => {
  const installed: number[] = [];
  const modules = [TitleComponent, GridComponent, DataZoomComponent].map((ext, i) => () => {
    installed.push(i);
    echarts.use(ext);
  });
  function App() {
    const [step, setStep] = React.useState(0);
    const save = React.useCallback((chart: echarts.ECharts | null) => {
      if (chart) setStep(i => Math.min(i + 1, modules.length - 1));
    }, []);
    return <LineChart ref={save} {...axes} series={a} use={[modules[step]!]} />;
  }
  render(<App />);
  expect(installed).toEqual([0, 1, 2]);
});

it('keeps interactions when adding a globally preinstalled title', () => {
  echarts.use(TitleComponent);
  const legend = {};
  const series = [a, b];
  const view = (withTitle: boolean) => (
    <LineChart ref={ref} {...axes} series={series}>
      <Legend legend={legend} />
      {withTitle && <Title title={{ text: 'Sales' }} />}
    </LineChart>
  );
  const before = render(view(false));
  before.dispatchAction({ type: 'legendUnSelect', name: 'B' });
  expect(before.getOption().legend).toMatchObject([{ selected: { B: false } }]);
  const after = render(view(true));
  expect(after).toBe(before);
  expect(after.getOption().title).toMatchObject([{ text: 'Sales' }]);
  expect(after.getOption().legend).toMatchObject([{ selected: { B: false } }]);
});
