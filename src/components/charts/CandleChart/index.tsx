'use client';
import dynamic from 'next/dynamic';
const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type Props = { chartData: any[]; chartOptions?: any };

const CandleChart = (props: Props) => {
  const { chartData, chartOptions } = props;

  const baseOptions = {
    chart: {
      type: 'candlestick',
      toolbar: { show: true, tools: { download: false } },
      zoom: { enabled: true },
      animations: { enabled: true, speed: 400 },
    },
    grid: { borderColor: '#2a2f45', strokeDashArray: 2, padding: { left: 8, right: 8 } },
    xaxis: { type: 'datetime', axisBorder: { show: false }, axisTicks: { show: false }, labels: { datetimeUTC: false } },
    yaxis: { opposite: true, decimalsInFloat: 2, labels: { style: { colors: '#A3AED0' } } },
    plotOptions: { candlestick: { wick: { useFillColor: true }, colors: { upward: '#01B574', downward: '#E31A1A' } } },
    tooltip: { shared: true, x: { format: 'yyyy-MM-dd HH:mm' }, theme: 'dark' },
    theme: { mode: 'dark' },
  };

  const merged = { ...baseOptions, ...(chartOptions || {}) };

  // @ts-ignore
  return <Chart options={merged} type="candlestick" width="100%" height="100%" series={chartData} />;
};

export default CandleChart; 