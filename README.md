# @fanciers/echarts-react

> Using ECharts in React the Idiomatic Way, with Tree-Shaking Support! 🍃

```shell
npm install @fanciers/echarts-react
```

```tsx
import { CanvasRenderer, LineChart, echarts } from '@fanciers/echarts-react';

echarts.use([CanvasRenderer]);

function Demo() {
  return (
    <LineChart
      style={{ width: 480, height: 300 }}
      xAxis={{
        type: 'category',
        data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      }}
      yAxis={{ type: 'value' }}
      series={[
        {
          type: 'line',
          data: [150, 230, 224, 218, 135, 147, 260],
        },
      ]}
    />
  );
}
```

Set the chart's width and height with `style` or CSS. It resizes automatically as its container changes.

## Combining charts and components

Use `compose` to add series types. Child components register their ECharts modules and contribute options to the same chart.

```tsx
import { BarChart, CanvasRenderer, Legend, LineChart, Title, echarts } from '@fanciers/echarts-react';
import { useRef } from 'react';

echarts.use(CanvasRenderer);

function Sales({ showTarget }: { showTarget: boolean }) {
  const ref = useRef<echarts.ECharts>(null);
  return (
    <LineChart
      ref={ref}
      style={{ height: 300 }}
      compose={[BarChart]}
      xAxis={{ type: 'category', data: ['Jan', 'Feb', 'Mar'] }}
      yAxis={{ type: 'value' }}
      series={[
        { id: 'sales', name: 'Sales', type: 'bar', data: [12, 18, 15] },
        ...(showTarget ? [{ id: 'target', name: 'Target', type: 'line' as const, data: [15, 15, 15] }] : []),
      ]}
    >
      <Title title={{ text: 'Monthly sales' }} />
      <Legend legend={{ bottom: 0 }} />
    </LineChart>
  );
}
```

## Updating a chart

- Treat options as immutable. Pass a new object or array when its contents change. Stable references let the chart skip updates when only the container changes.
- Use stable component IDs. Shorten `series` to remove lines or bars, or pass `series={[]}` to clear them all. The toolbox's Restore action returns to the latest React configuration.
- Series match by ID first, then name, then position. Include every series you want to keep. A partial update can repeat the same `type` or omit it. For example, changing only `lineStyle.width` preserves the data and `lineStyle.color` across Restore and chart recreation. Changing the series type starts a new configuration.
- Partial component updates also keep earlier fields from the same React component. Updating a title’s style keeps its text. To start fresh, give the child a new React `key` or use a new ECharts ID.
- Update individual `Graphic` elements by ID. Omitted elements stay in place. Use `$action: 'remove'` to delete an element or `$action: 'replace'` to replace it.
- `VisualMap` treats `inRange`, `outOfRange`, `target`, `controller`, and `color` as a group. When changing a mapping, include the other mappings you want to keep.
- Restore and chart recreation keep partial updates to global options such as `textStyle`. A title can switch from `left` to `right`, and either end of a DataZoom range can switch between percentages and axis values.
- Data updates preserve interactions. Moving an ID to a different index, changing overlapping parent and child options, or replacing timeline or media rules can reset zoom and legend selections.

## Adding extensions

- Adding a `Title`, `Graphic`, `Dataset`, `Calendar`, or `Matrix` child keeps the current instance. Extensions that register processors or actions can require a new instance. Use a callback ref to attach listeners to each new instance.
- Declare anticipated chart types in `compose` from the first render. To keep zoom and legend selections when showing an optional `DataZoom` child, preload `DataZoomComponent` from `echarts/components` with `use={DataZoomComponent}`.
- Define custom installers outside the component or wrap them in `useCallback`. If a callback ref switches installers without changing chart options, use an explicit list such as `use={chart ? [DataZoomComponent] : [TitleComponent]}`.
- A ref that updates React state can repeatedly recreate inline installers. The chart allows up to four consecutive ref-triggered replacements per list position. Parent updates can still supply a new installer. Reusing an installed module or removing the position resets the limit.
