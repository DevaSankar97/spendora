import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
} from 'chart.js';
import { formatCurrency } from '../../utils/format';

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler);

export default function TrendLine({ labels = [], values = [] }) {
  const chartData = {
    labels,
    datasets: [
      {
        label: 'Spending',
        data: values,
        borderColor: '#0F6E6E',
        backgroundColor: 'rgba(15, 110, 110, 0.1)',
        pointBackgroundColor: '#0F6E6E',
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.35,
        fill: true,
        borderWidth: 2.5,
      },
    ],
  };

  const options = {
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: { label: (ctx) => formatCurrency(ctx.parsed.y) },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: '#EDEFF5' },
        ticks: { callback: (v) => formatCurrency(v).replace('.00', '') },
      },
      x: {
        grid: { display: false },
      },
    },
  };

  return (
    <div style={{ height: 280 }}>
      <Line data={chartData} options={options} />
    </div>
  );
}
