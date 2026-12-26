import React from 'react';
import { composeOption, sameProps, updateOption, type ChartOptions } from './options.js';
import { bindRestore } from './restore.js';
import { echarts, register, type ChartContextValue, type EChartExt } from './shared.js';

interface ChartState extends ChartContextValue {
  applied?: ChartOptions;
}

type Installer = Exclude<EChartExt, readonly unknown[]>;

interface RefNotification {
  installerProps: echarts.EChartsCoreOption | undefined;
  published: readonly Installer[];
}

// A state-setting ref can create a new installer on every render. Such a
// sequence is indistinguishable from deliberate swaps until it stops.
const MAX_REF_REPLACEMENTS = 4;

function mountChart(container: HTMLDivElement, ctx: ChartState) {
  ctx.needsInit = false;
  const chart = echarts.init(container, null);
  let sources: [object, echarts.EChartsCoreOption][] = [];
  let frame: number | null = null;
  let disposed = false;
  const observer = new ResizeObserver(() => {
    if (disposed || frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!disposed && container.clientWidth > 0 && container.clientHeight > 0) chart.resize();
    });
  });
  observer.observe(container);

  const unbindRestore = bindRestore(chart, () => ctx.applied);

  return {
    chart,
    update(next: [object, echarts.EChartsCoreOption][]) {
      if (
        sources.length === next.length &&
        sources.every(([owner, source], i) => owner === next[i]![0] && sameProps(source, next[i]![1]))
      ) {
        return;
      }
      const option = composeOption(next, ctx.applied);
      updateOption(chart, sources.length ? ctx.applied : undefined, option);
      sources = next;
      ctx.applied = option;
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
      unbindRestore();
      chart.dispose();
    },
  };
}

export function useChart(
  ref: React.ForwardedRef<echarts.ECharts>,
  extensions: EChartExt[],
  use: EChartExt | undefined,
  props: echarts.EChartsCoreOption,
) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const instance = React.useRef<ReturnType<typeof mountChart> | null>(null);
  const [ctx] = React.useState<ChartState>(() => ({ options: new Map(), extensions: new WeakSet() }));
  const notification = React.useRef<RefNotification | null>(null);
  const replacements = React.useRef<number[]>([]);
  const [generation, restart] = React.useReducer(n => n + 1, 0);
  const installers = Array.isArray(use) ? use : use ? [use] : [];

  // Child layout effects register their extensions before the parent's init.
  React.useLayoutEffect(() => {
    for (const ext of extensions) register(ctx, ext);
    // Parent updates can always install a new module. If ref feedback never
    // settles, keep that slot capped until a render reuses its installer.
    // The restart itself reuses props and does not count as a stable render.
    const pending = instance.current ? notification.current : null;
    const counts = replacements.current;
    counts.length = installers.length;
    if (pending?.installerProps && typeof use === 'function' && sameProps(pending.installerProps, props)) return;
    for (const [i, installer] of installers.entries()) {
      if (ctx.extensions.has(installer)) {
        if (instance.current) counts[i] = 0;
        continue;
      }
      const prior = pending?.published[i];
      if (prior && !installers.includes(prior)) {
        const count = counts[i] ?? 0;
        if (count >= MAX_REF_REPLACEMENTS) continue;
        counts[i] = count + 1;
      }
      register(ctx, installer);
    }
  });

  React.useLayoutEffect(() => {
    const current = (instance.current = mountChart(containerRef.current!, ctx));
    return () => {
      current.dispose();
      instance.current = null;
    };
  }, [ctx, generation]);

  React.useImperativeHandle(ref, () => {
    if (typeof ref === 'function') {
      if (!notification.current) {
        queueMicrotask(() => {
          notification.current = null;
        });
      }
      notification.current = {
        installerProps: typeof use === 'function' ? props : undefined,
        published: installers,
      };
    }
    return instance.current!.chart;
  }, [generation]);

  React.useLayoutEffect(() => {
    const current = instance.current!;
    const flush = () => {
      if (ctx.needsInit) {
        restart();
        return;
      }
      current.update([...ctx.options, [containerRef, props]]);
    };
    let scheduled = false;
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (ctx.onChange === schedule) flush();
      });
    };
    // Parent commits flush in layout; child-only commits batch into a microtask.
    ctx.onChange = schedule;
    flush();
    return () => {
      delete ctx.onChange;
    };
  });
  return { ctx, containerRef };
}
