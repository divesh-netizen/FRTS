import { useEffect, useMemo, useRef } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

const HorizontalStatsChart = ({
  series = [],
  loading = false,
  onTimeSelect = null
}) => {
  const chartRef = useRef(null);
  const plotRef = useRef(null);
  const resizeObserverRef = useRef(null);

  const data = useMemo(() => {
    if (!series.length) return null;

    const times = new Array(series.length);
    const counts = new Array(series.length);

    for (let i = 0; i < series.length; i++) {
      times[i] = series[i].time;
      counts[i] = series[i].count;
    }

    return [times, counts];
  }, [series]);

  const stats = useMemo(() => {
    if (!series.length) return { min: 0, max: 0, avg: 0 };

    let max = 0;
    let sum = 0;

    for (let i = 0; i < series.length; i++) {
      const c = series[i].count;
      if (c > max) max = c;
      sum += c;
    }

    return {
      min: 0,
      max,
      avg: Math.round(sum / series.length)
    };
  }, [series]);

  useEffect(() => {
    if (!data || !chartRef.current) return;

    if (plotRef.current) {
      plotRef.current.destroy();
      plotRef.current = null;
    }

    const u = new uPlot(
      {
        width: chartRef.current.clientWidth,
        height: 120,
        scales: {
          x: { time: true },
          y: {
            auto: false,
            range: () => [stats.min, stats.max]
          }
        },
        axes: [
          {
            grid: { show: false },
            stroke: '#CBD5E1',
            values: (_, ticks) =>
              ticks.map(t =>
                new Date(t * 1000).toLocaleTimeString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false
                })
              )
          },
          {
            side: 3,
            grid: { show: false },
            stroke: '#CBD5E1',
            ticks: { show: false },
            splits: () => [stats.min, stats.avg, stats.max],
            values: () => [
              stats.min.toString(),
              stats.avg.toString(),
              stats.max.toString()
            ]
          }
        ],
        series: [
          {},
          {
            label: 'People Count',
            stroke: '#eb254d',
            width: 2,
            fill: 'rgba(243,246,59,0.18)'
          }
        ],
        cursor: {
          drag: { setScale: false }
        },
        hooks: {
          draw: [
            (u) => {
              if (stats.avg > 0) {
                const ctx = u.ctx;
                const y = u.valToPos(stats.avg, 'y', true);

                ctx.save();
                ctx.strokeStyle = 'rgba(245,158,11,0.7)';
                ctx.setLineDash([4, 4]);
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(u.bbox.left, y);
                ctx.lineTo(u.bbox.left + u.bbox.width, y);
                ctx.stroke();
                ctx.restore();
              }
            }
          ]
        }
      },
      data,
      chartRef.current
    );

    if (onTimeSelect) {
      const handleClick = () => {
        const idx = u.cursor.idx;
        if (idx == null || idx < 0) return;

        const ts = data[0][idx];
        if (ts != null) onTimeSelect(ts);
      };

      u.root.addEventListener('mousedown', handleClick);

      resizeObserverRef.current = new ResizeObserver(() => {
        if (!plotRef.current) return;
        plotRef.current.setSize({
          width: chartRef.current.clientWidth,
          height: 120
        });
      });

      resizeObserverRef.current.observe(chartRef.current);

      plotRef.current = u;

      return () => {
        u.root.removeEventListener('mousedown', handleClick);
        resizeObserverRef.current?.disconnect();
        u.destroy();
        plotRef.current = null;
      };
    }

    plotRef.current = u;

    return () => {
      resizeObserverRef.current?.disconnect();
      u.destroy();
      plotRef.current = null;
    };
  }, [data, stats]);

  useEffect(() => {
    if (!plotRef.current || !data) return;
    plotRef.current.setData(data);
  }, [data]);

  if (loading && !series.length) {
    return (
      <div className="horizontal-stats-chart">
        <div className="chart-loading-state">
          <div className="loading-spinner" />
          <span>Loading statistics...</span>
        </div>
      </div>
    );
  }

  if (!series.length) {
    return (
      <div className="horizontal-stats-chart">
        <div className="chart-empty-state">
          <span>No data available</span>
        </div>
      </div>
    );
  }

  return (
    <div className="horizontal-stats-chart">
      <div className="chart-header">
        <h3 className="chart-title">People Count Analytics</h3>
        {loading && <span className="loading-badge">Updating...</span>}
      </div>
      <div className="chart-body">
        <div ref={chartRef} />
      </div>
    </div>
  );
};

export default HorizontalStatsChart;