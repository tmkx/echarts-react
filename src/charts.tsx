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
import React from 'react';
import { ChartContext, type ComponentOption, type EChartExt, type Simplify, type echarts } from './shared.js';
import { useChart } from './use-chart.js';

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

function defineChart<T extends ComponentOption>(ext: EChartExt) {
  const ChartComponent = React.forwardRef(
    (
      { className, style, containerProps, compose, use, children, ...props }: ChartBaseProps<ChartComponentType[]>,
      ref: React.ForwardedRef<echarts.ECharts>,
    ) => {
      const extensions = [ext, ...(compose ?? []).map(component => component.ext)];
      const { ctx, containerRef } = useChart(ref, extensions, use, props);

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

export const HeatmapChart = /*#__PURE__*/ defineChart<HeatmapSeriesOption | GridComponentOption>([
  EChartHeatmapChart,
  GridComponent,
]);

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
