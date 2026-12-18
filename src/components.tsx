import type {
  BrushComponentOption,
  CalendarComponentOption,
  ComposeOption,
  DatasetComponentOption,
  DataZoomComponentOption,
  GeoComponentOption,
  GraphicComponentOption,
  LegendComponentOption,
  MarkAreaComponentOption,
  MarkLineComponentOption,
  MarkPointComponentOption,
  MatrixComponentOption,
  PolarComponentOption,
  RadarComponentOption,
  SingleAxisComponentOption,
  TimelineComponentOption,
  TitleComponentOption,
  ToolboxComponentOption,
  TooltipComponentOption,
  VisualMapComponentOption,
} from 'echarts';
import {
  BrushComponent,
  CalendarComponent,
  DatasetComponent,
  DataZoomComponent,
  GeoComponent,
  GraphicComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  MarkPointComponent,
  MatrixComponent,
  PolarComponent,
  RadarComponent,
  SingleAxisComponent,
  TimelineComponent,
  TitleComponent,
  ToolboxComponent,
  TooltipComponent,
  TransformComponent,
  VisualMapComponent,
} from 'echarts/components';
import type { ComponentOption } from 'echarts/types/src/util/types.js';
import React from 'react';
import { useChartContext, useRegister, type EChartExt } from './shared.js';

function defineComponent<T extends ComponentOption>(ext: EChartExt) {
  return function ChartComponent(props: ComposeOption<T>) {
    const ctx = useChartContext();
    const key = React.useRef(null);

    useRegister(echarts => {
      echarts.use(ext);
    });

    React.useLayoutEffect(() => {
      ctx.options.set(key, props);
      ctx.onChange?.();
    });

    React.useLayoutEffect(() => {
      return () => {
        ctx.options.delete(key);
        ctx.onChange?.();
      };
    }, [ctx]);

    return null;
  };
}

export const Brush = /*#__PURE__*/ defineComponent<BrushComponentOption>([BrushComponent]);

export const Calendar = /*#__PURE__*/ defineComponent<CalendarComponentOption>([CalendarComponent]);

export const Dataset = /*#__PURE__*/ defineComponent<DatasetComponentOption>([DatasetComponent, TransformComponent]);

export const DataZoom = /*#__PURE__*/ defineComponent<DataZoomComponentOption>([DataZoomComponent]);

export const Geo = /*#__PURE__*/ defineComponent<GeoComponentOption>([GeoComponent]);

export const Graphic = /*#__PURE__*/ defineComponent<GraphicComponentOption>([GraphicComponent]);

export const Legend = /*#__PURE__*/ defineComponent<LegendComponentOption>(LegendComponent);

export const MarkArea = /*#__PURE__*/ defineComponent<MarkAreaComponentOption>(MarkAreaComponent);

export const MarkLine = /*#__PURE__*/ defineComponent<MarkLineComponentOption>(MarkLineComponent);

export const MarkPoint = /*#__PURE__*/ defineComponent<MarkPointComponentOption>(MarkPointComponent);

export const Matrix = /*#__PURE__*/ defineComponent<MatrixComponentOption>(MatrixComponent);

export const Polar = /*#__PURE__*/ defineComponent<PolarComponentOption>(PolarComponent);

export const Radar = /*#__PURE__*/ defineComponent<RadarComponentOption>(RadarComponent);

export const SingleAxis = /*#__PURE__*/ defineComponent<SingleAxisComponentOption>(SingleAxisComponent);

export const Timeline = /*#__PURE__*/ defineComponent<TimelineComponentOption>(TimelineComponent);

export const Title = /*#__PURE__*/ defineComponent<TitleComponentOption>(TitleComponent);

export const Toolbox = /*#__PURE__*/ defineComponent<ToolboxComponentOption>(ToolboxComponent);

export const Tooltip = /*#__PURE__*/ defineComponent<TooltipComponentOption>(TooltipComponent);

export const VisualMap = /*#__PURE__*/ defineComponent<VisualMapComponentOption>(VisualMapComponent);
