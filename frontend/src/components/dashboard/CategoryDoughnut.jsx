import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { colorForIndex, formatCurrency } from '../../utils/format';
import EmptyState from '../common/EmptyState';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function CategoryDoughnut({ data = [] }) {
  if (!data.length) {
    return <EmptyState icon="budgets" title="No spending yet" message="Add expenses to see your category breakdown." />;
  }

  const chartData = {
    labels: data.map((d) => d.category),
    datasets: [
      {
        data: data.map((d) => d.amount),
        backgroundColor: data.map((_, i) => colorForIndex(i)),
        borderWidth: 2,
        borderColor: '#fff',
        hoverOffset: 6,
      },
    ],
  };

  const options = {
    cutout: '68%',
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          font: { family: 'Inter', size: 12 },
          padding: 14,
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.label}: ${formatCurrency(ctx.parsed)}`,
        },
      },
    },
  };

  return (
    <div style={{ height: 280 }}>
      <Doughnut data={chartData} options={options} />
    </div>
  );
}
