import type {
  BarSeriesOption,
  ChordSeriesOption,
  ComposeOption,
  EffectScatterSeriesOption,
  FunnelSeriesOption,
  GraphSeriesOption,
  GridComponentOption,
  HeatmapSeriesOption,
  LineSeriesOption,
  PieSeriesOption,
  RadarSeriesOption,
  SankeySeriesOption,
  ScatterSeriesOption,
  SunburstSeriesOption,
  ThemeRiverSeriesOption,
  ToolboxComponentOption,
} from 'echarts';
import {
  BarChart as EChartBarChart,
  ChordChart as EChartChordChart,
  EffectScatterChart as EChartEffectScatterChart,
  FunnelChart as EChartFunnelChart,
  GraphChart as EChartGraphChart,
  HeatmapChart as EChartHeatmapChart,
  LineChart as EChartLineChart,
  PieChart as EChartPieChart,
  RadarChart as EChartRadarChart,
  ScatterChart as EChartScatterChart,
  SankeyChart as EChartSankeyChart,
  SunburstChart as EChartSunburstChart,
  ThemeRiverChart as EChartThemeRiverChart,
} from 'echarts/charts';
import { GridComponent } from 'echarts/components';
import type { ComponentOption } from 'echarts/types/src/util/types.js';
import React from 'react';
import {
  ChartContext,
  defaultSetOptionOpt,
  echarts,
  useInitialChartContext,
  useRegister,
  type ChildOptions,
  type EChartExt,
  type Simplify,
} from './shared.js';

interface ChartBaseProps<T extends readonly ChartComponentType[]> {
  className?: string;
  style?: React.CSSProperties;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  compose?: [...T];
  use?: EChartExt;
  children?: React.ReactNode;
}

type ResolveComponentOption<T extends ComponentOption | ChartComponentType> = T extends ComponentOption
  ? T
  : T extends ChartComponentType<infer P>
    ? P
    : never;

type ResolveChartOptionProps<T extends ComponentOption> = [T] extends [never] ? {} : Simplify<ComposeOption<T>>;

interface ChartComponentType<in T extends ComponentOption = any> {
  <U extends readonly ChartComponentType[] = []>(
    props: ChartBaseProps<U> &
      echarts.EChartsCoreOption &
      ResolveChartOptionProps<ResolveComponentOption<T | U[number]>> & {
        ref?: React.Ref<echarts.ECharts>;
      },
  ): React.JSX.Element;

  ext: EChartExt;
}

function getBaseOption(option: echarts.EChartsCoreOption): Record<string, unknown> {
  return option.baseOption ? { ...option.baseOption, timeline: option.baseOption.timeline ?? option.timeline } : option;
}

function hasComponentOption(value: unknown) {
  return Array.isArray(value) ? value.length > 0 : value != null;
}

function hasToolboxRestore(option: Record<string, unknown>) {
  const toolbox = option.toolbox as ToolboxComponentOption | ToolboxComponentOption[] | undefined;
  return (Array.isArray(toolbox) ? toolbox : [toolbox]).some(
    item => item?.show !== false && item?.feature?.restore && item.feature.restore.show !== false,
  );
}

function updateRestoreSnapshot(chart: echarts.ECharts, sources: echarts.EChartsCoreOption[]) {
  let options: echarts.EChartsCoreOption['options'];
  let media: echarts.EChartsCoreOption['media'];
  for (const source of sources) {
    if (source.options?.length) options = source.options;
    if (source.media?.length) media = source.media;
  }
  // getOption() only contains the active option, not timeline frames or media rules.
  chart.setOption({ ...chart.getOption(), ...(options && { options }), ...(media && { media }) }, { notMerge: true });
}

function applyOptions(
  chart: echarts.ECharts,
  previous: ChildOptions | null,
  current: ChildOptions,
  props: echarts.EChartsCoreOption,
) {
  const removedTypes = new Set<string>();
  for (const [key, option] of previous ?? []) {
    const next = current.get(key);
    if (next === option) continue;
    const nextBase = next && getBaseOption(next);
    for (const [type, value] of Object.entries(getBaseOption(option))) {
      if (hasComponentOption(value) && !hasComponentOption(nextBase?.[type]) && echarts.ComponentModel.hasClass(type)) {
        removedTypes.add(type);
      }
    }
  }

  // Normal merge retains omitted components. Clear affected types before replaying surviving options.
  if (removedTypes.size > 0) {
    chart.setOption({}, { ...defaultSetOptionOpt, replaceMerge: [...removedTypes] });
  }
  for (const [key, option] of current) {
    if (removedTypes.size > 0 || previous?.get(key) !== option) chart.setOption(option, defaultSetOptionOpt);
  }
  const sources = [...current.values(), props];
  const restore = sources.some(
    option =>
      hasToolboxRestore(getBaseOption(option)) ||
      option.options?.some(hasToolboxRestore) ||
      option.media?.some(({ option }) => hasToolboxRestore(option)),
  );
  chart.setOption(props, restore ? defaultSetOptionOpt : undefined);
  if (restore) updateRestoreSnapshot(chart, sources);
}

function defineChart<T extends ComponentOption>(ext: EChartExt) {
  const ChartComponent = React.forwardRef(
    (
      { className, style, containerProps, compose, use, children, ...props }: ChartBaseProps<any>,
      ref: React.ForwardedRef<echarts.ECharts>,
    ) => {
      const containerRef = React.useRef<HTMLDivElement>(null);
      const chartRef = React.useRef<echarts.ECharts | null>(null);
      const ctx = useInitialChartContext();
      const appliedOptions = React.useRef<ChildOptions | null>(null);

      useRegister(echarts => {
        echarts.use([ext, use, compose?.map(comp => comp.ext).flat() || []].flat().filter(Boolean));
      });

      React.useLayoutEffect(() => {
        const container = containerRef.current!;
        const chart = (chartRef.current = echarts.init(container, null));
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

        return () => {
          disposed = true;
          observer.disconnect();
          if (frame !== null) cancelAnimationFrame(frame);
          chart.dispose();
          chartRef.current = null;
          appliedOptions.current = null;
        };
      }, []);

      React.useImperativeHandle(ref, () => chartRef.current!, []);

      React.useLayoutEffect(() => {
        const chart = chartRef.current;
        if (!chart) return;
        const flush = () => {
          const options = new Map(ctx.options);
          applyOptions(chart, appliedOptions.current, options, props);
          appliedOptions.current = options;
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

      return (
        <ChartContext.Provider value={ctx}>
          <div className={className} style={style} {...containerProps} ref={containerRef} />
          {children}
        </ChartContext.Provider>
      );
    },
  ) as unknown as ChartComponentType<T>;
  ChartComponent.ext = ext;
  return ChartComponent;
}

export const BaseChart = /*#__PURE__*/ defineChart<never>([]);

export const BarChart = /*#__PURE__*/ defineChart<BarSeriesOption | GridComponentOption>([
  EChartBarChart,
  GridComponent,
]);

export const ChordChart = /*#__PURE__*/ defineChart<ChordSeriesOption>([EChartChordChart]);

export const EffectScatterChart = /*#__PURE__*/ defineChart<EffectScatterSeriesOption | GridComponentOption>([
  EChartEffectScatterChart,
  GridComponent,
]);

export const FunnelChart = /*#__PURE__*/ defineChart<FunnelSeriesOption>([EChartFunnelChart]);

export const GraphChart = /*#__PURE__*/ defineChart<GraphSeriesOption>([EChartGraphChart]);

export const HeatmapChart = /*#__PURE__*/ defineChart<HeatmapSeriesOption>([EChartHeatmapChart]);

export const LineChart = /*#__PURE__*/ defineChart<LineSeriesOption | GridComponentOption>([
  EChartLineChart,
  GridComponent,
]);

export const PieChart = /*#__PURE__*/ defineChart<PieSeriesOption>([EChartPieChart]);

export const RadarChart = /*#__PURE__*/ defineChart<RadarSeriesOption>([EChartRadarChart]);

export const ScatterChart = /*#__PURE__*/ defineChart<ScatterSeriesOption | GridComponentOption>([
  EChartScatterChart,
  GridComponent,
]);

export const SankeyChart = /*#__PURE__*/ defineChart<SankeySeriesOption>([EChartSankeyChart]);

export const SunburstChart = /*#__PURE__*/ defineChart<SunburstSeriesOption>([EChartSunburstChart]);

export const ThemeRiverChart = /*#__PURE__*/ defineChart<ThemeRiverSeriesOption>([EChartThemeRiverChart]);
