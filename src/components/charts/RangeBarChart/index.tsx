'use client';
import dynamic from 'next/dynamic';
const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

const RangeBarChart = (props: any) => {
  const { chartData, chartOptions } = props;
  return (
    // @ts-ignore
    <Chart
      options={chartOptions}
      type="rangeBar"
      width="100%"
      height="100%"
      series={chartData}
    />
  );
};

export default RangeBarChart; 