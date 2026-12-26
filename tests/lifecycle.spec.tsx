// @vitest-environment happy-dom

import { LineChart, SVGRenderer, Timeline, Title, Toolbox } from '@fanciers/echarts-react';
import type { ECharts } from 'echarts/core';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

const { init } = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock('echarts/core', async importOriginal => ({
  ...(await importOriginal<typeof import('echarts/core')>()),
  init,
}));

function createChart() {
  return {
    on: vi.fn(),
    off: vi.fn(),
    dispatchAction: vi.fn(),
    dispose: vi.fn(),
    resize: vi.fn(),
    setOption: vi.fn(),
    getOption: vi.fn(() => ({})),
  };
}

let host: HTMLDivElement;
let root: Root;
let chart: ReturnType<typeof createChart>;

function render(element: React.ReactNode) {
  act(() => root.render(element));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  chart = createChart();
  init.mockReset().mockReturnValue(chart);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('transfers the instance to a new ref without reinitializing it', () => {
  const ref = React.createRef<ECharts>();
  const callback = vi.fn();
  render(<LineChart ref={ref} />);
  expect(ref.current).toBe(chart);
  expect(chart.getOption).not.toHaveBeenCalled();

  render(<LineChart ref={callback} />);
  expect(ref.current).toBeNull();
  expect(callback).toHaveBeenLastCalledWith(chart);
  expect(init).toHaveBeenCalledTimes(1);

  render(null);
  expect(callback).toHaveBeenLastCalledWith(null);
  expect(chart.dispose).toHaveBeenCalledTimes(1);
});

it('removes the restore listener and reinstates the original dispatch method on unmount', () => {
  const dispatch = chart.dispatchAction;
  const off = chart.off;
  render(<LineChart />);
  const listener = chart.on.mock.calls.find(([event]) => event === 'restore')?.[1];
  expect(listener).toBeTypeOf('function');
  chart.dispatchAction({ type: 'highlight' }, true);
  expect(dispatch).toHaveBeenCalledWith({ type: 'highlight' }, true);
  expect(chart.setOption).toHaveBeenCalledTimes(1);
  render(null);
  expect(chart.off).toBe(off);
  expect(off).toHaveBeenCalledWith('restore', listener);
  expect(chart.dispatchAction).toBe(dispatch);
});

it('disposes both instances when StrictMode remounts the chart', () => {
  const first = createChart();
  init.mockReturnValueOnce(first);
  const ref = React.createRef<ECharts>();
  render(
    <React.StrictMode>
      <LineChart ref={ref} />
    </React.StrictMode>,
  );
  expect(first.dispose).toHaveBeenCalledTimes(1);
  expect(chart.dispose).not.toHaveBeenCalled();
  expect(ref.current).toBe(chart);

  render(null);
  expect(chart.dispose).toHaveBeenCalledTimes(1);
  expect(ref.current).toBeNull();
});

it('resizes a visible container once per frame and cancels pending work on unmount', () => {
  const observe = vi.fn();
  const disconnect = vi.fn();
  let notifyResize!: () => void;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        notifyResize = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  render(<LineChart />);
  const container = host.firstElementChild!;
  expect(observe).toHaveBeenCalledWith(container);
  const width = vi.spyOn(container, 'clientWidth', 'get').mockReturnValue(0);
  vi.spyOn(container, 'clientHeight', 'get').mockReturnValue(300);

  notifyResize();
  vi.advanceTimersToNextFrame();
  expect(chart.resize).not.toHaveBeenCalled();

  width.mockReturnValue(480);
  notifyResize();
  notifyResize();
  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersToNextFrame();
  expect(chart.resize).toHaveBeenCalledTimes(1);

  notifyResize();
  render(null);
  expect(disconnect).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

async function createSvgChart() {
  const echarts = await vi.importActual<typeof import('echarts/core')>('echarts/core');
  echarts.use(SVGRenderer);
  const instance = echarts.init(null, null, { renderer: 'svg', ssr: true, width: 480, height: 300 });
  init.mockReturnValue(instance);
  return instance;
}

it('applies child-only updates and drops unmounted configuration', async () => {
  const instance = await createSvgChart();

  function ToggleTitle() {
    const [text, setText] = React.useState<string | null>('Initial');
    return (
      <>
        <button onClick={() => setText(text === 'Initial' ? 'Updated' : null)}>Change title</button>
        {text && <Title title={{ id: 'child', text }} />}
      </>
    );
  }

  render(
    <LineChart
      title={{ id: 'parent', text: 'Parent' }}
      xAxis={{ type: 'category', data: ['A'] }}
      yAxis={{ type: 'value' }}
      series={{ type: 'line', data: [1] }}
    >
      <ToggleTitle />
      <Toolbox toolbox={{ feature: { restore: {} } }} />
    </LineChart>,
  );

  const changeTitle = async () => {
    await act(async () => host.querySelector('button')!.click());
    return instance.getOption().title;
  };
  expect(await changeTitle()).toEqual([
    expect.objectContaining({ id: 'child', text: 'Updated' }),
    expect.objectContaining({ id: 'parent', text: 'Parent' }),
  ]);
  expect(await changeTitle()).toEqual([expect.objectContaining({ id: 'parent', text: 'Parent' })]);
  expect(instance.getOption().series).toEqual([expect.objectContaining({ data: [1] })]);

  instance.setOption({ title: { id: 'parent', text: 'Temporary' } });
  instance.dispatchAction({ type: 'restore' });
  expect(instance.getOption().title).toEqual([expect.objectContaining({ id: 'parent', text: 'Parent' })]);
});

it.each([false, true])('keeps timeline frames when toolbox restore is %s', async restore => {
  const instance = await createSvgChart();
  render(
    <LineChart
      xAxis={{ type: 'category', data: ['A'] }}
      yAxis={{ type: 'value' }}
      series={{ type: 'line', data: [1] }}
      options={[{ series: { data: [1] } }, { series: { data: [2] } }]}
    >
      <Timeline timeline={{ axisType: 'category', data: ['A', 'B'] }} />
      {restore && <Toolbox toolbox={{ feature: { restore: {} } }} />}
    </LineChart>,
  );

  instance.dispatchAction({ type: 'timelineChange', currentIndex: 1 });
  expect(instance.getOption().series).toEqual([expect.objectContaining({ data: [2] })]);
  if (restore) {
    instance.dispatchAction({ type: 'restore' });
    expect(instance.getOption().series).toEqual([expect.objectContaining({ data: [1] })]);
  }
});
