if (window.lucide) {
  window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
}

const chartData = document.getElementById('dados-graficos');

if (chartData) {
  const data = JSON.parse(chartData.textContent);
  const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const count = new Intl.NumberFormat('pt-BR');

  document.querySelectorAll('[data-chart]').forEach((section) => {
    const revenue = section.dataset.chart === 'receitas';
    const labels = revenue ? data.meses : data.status;
    const values = revenue ? data.receitas : data.contagens;
    const format = revenue ? currency : count;

    if (!Array.isArray(labels) || !Array.isArray(values) || labels.length !== values.length) {
      return;
    }

    const emptyMessage = section.querySelector('[data-chart-empty]');
    if (!labels.length) {
      emptyMessage.textContent = 'Nenhum dado no período.';
      return;
    }

    const details = section.querySelector('[data-chart-data]');
    const list = document.createElement('dl');
    list.className = 'totals';
    labels.forEach((label, index) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      term.textContent = label;
      value.textContent = values[index] == null ? '—' : format.format(values[index]);
      row.append(term, value);
      list.append(row);
    });
    details.append(list);
    details.hidden = false;
    emptyMessage.hidden = true;

    if (!window.Chart) {
      details.open = true;
      return;
    }

    const chartArea = section.querySelector('.chart-area');
    chartArea.hidden = false;
    new window.Chart(chartArea.querySelector('canvas'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: revenue ? '#bf531c' : '#345b6c',
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: revenue ? 'x' : 'y',
        maintainAspectRatio: false,
        animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 250 },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ({ raw }) => format.format(raw) } },
        },
        scales: revenue ? { y: { beginAtZero: true } } : { x: { beginAtZero: true } },
      },
    });
  });
}
