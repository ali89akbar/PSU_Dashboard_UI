import React, { useRef, useEffect } from 'react';
import { Chart, registerables } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { COLORS, CHART_DEFAULTS } from '../utils/chartHelpers';

Chart.register(...registerables, ChartDataLabels);

/**
 * Generic chart wrapper. Destroys and recreates the chart on config change.
 * Props: type, data, options, height
 */
export default function ChartWidget({ type, data, options = {}, height = 240 }) {
  const canvasRef = useRef(null);
  const chartRef  = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || !data) return;
    if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }

    const mergedOptions = {
      ...CHART_DEFAULTS,
      ...options,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        ...(options.plugins || {}),
        datalabels: {
        display: type === 'bar' || type === 'doughnut' || type === 'pie' ? true : false,
        anchor: 'end',
        align: 'end',
        offset: -2,
        color: '#5A6280',
        font: { weight: 'bold', size: 12 },  // ← increased
        formatter: (val) => val > 0 ? val : '',
        ...((options.plugins || {}).datalabels || {})
},
        legend: {
          ...CHART_DEFAULTS.plugins.legend,
          ...((options.plugins || {}).legend || {}),
        },
      },
      onClick: options.onClick || null,
    };

    chartRef.current = new Chart(canvasRef.current, { type, data, options: mergedOptions });
    return () => { if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; } };
  }, [type, data, options]);

  return (
    <div className="chart-wrap" style={{ height }}>
      <canvas ref={canvasRef} />
    </div>
  );
}
