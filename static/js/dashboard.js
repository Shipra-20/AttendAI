const ctx = document.getElementById('trendChart');
if (ctx) {
  new Chart(ctx, {
    type: 'line',
    data: { labels: ['Week 1','Week 2','Week 3','Week 4','Week 5','Week 6'],
      datasets: [{ data: [74,77,75,80,79,82.4], borderColor: '#83e0c1', backgroundColor: 'rgba(131,224,193,.14)', fill: true, tension: .42, borderWidth: 3, pointRadius: 3, pointBackgroundColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.raw + '%' } } },
      scales: { y: { min: 60, max: 100, ticks: { callback: v => v + '%', color: '#8b91a2' }, grid: { color: '#edf0f3' }, border: { display: false } },
        x: { ticks: { color: '#8b91a2' }, grid: { display: false }, border: { display: false } } } }
  });
}
function updatePlan() {
  const total = Number(document.getElementById('total').value);
  const attended = Number(document.getElementById('attended').value);
  const target = Number(document.getElementById('target').value);
  const current = total > 0 ? attended / total * 100 : 0;
  let needed = 0;
  if (total <= 0 || attended < 0 || attended > total || target <= 0 || target > 100) {
    document.getElementById('plannerMessage').textContent = 'Enter valid values: attended must be between zero and total classes; target must be 1–100%.';
    document.getElementById('currentResult').textContent = '—';
    document.getElementById('neededResult').textContent = '—'; return;
  }
  if (current < target) needed = Math.ceil((target * total - 100 * attended) / (100 - target));
  document.getElementById('currentResult').textContent = current.toFixed(2) + '%';
  document.getElementById('neededResult').textContent = needed === 0 ? 'Already reached' : needed + ' classes';
  document.getElementById('plannerMessage').textContent = needed === 0 ? 'You are currently at or above your target.' : `Attend the next ${needed} classes without missing any to reach ${target}%.`;
}
document.getElementById('calculateBtn')?.addEventListener('click', updatePlan);
updatePlan();
