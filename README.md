# @fanciers/echarts-react

> Using ECharts in React the Idiomatic Way, with Tree-Shaking Support! 🍃

```shell
npm install @fanciers/echarts-react
```

```typescript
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
