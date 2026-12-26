// Compiled against the package exports in CI, without the source alias or skipLibCheck.
import { BarChart, CanvasRenderer, LineChart, Title, echarts } from '@fanciers/echarts-react';

echarts.use(CanvasRenderer);

export const chart = (
  <LineChart
    compose={[BarChart]}
    xAxis={{ type: 'category', data: ['A'] }}
    yAxis={{ type: 'value' }}
    series={[
      { type: 'line', data: [1] },
      { type: 'bar', data: [2] },
    ]}
  >
    <Title title={{ text: 'Mixed chart' }} />
  </LineChart>
);
