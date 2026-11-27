const search = document.getElementById('studentSearch');
search?.addEventListener('input', () => {
  const q = search.value.toLowerCase();
  document.querySelectorAll('#rosterBody tr').forEach(row => row.style.display = row.innerText.toLowerCase().includes(q) ? '' : 'none');
});
document.getElementById('markForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const message = document.getElementById('markMessage');
  const payload = { student_id: document.getElementById('studentId').value.trim(), status: document.getElementById('status').value };
  try {
    const response = await fetch('/api/attendance/mark', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    const result = await response.json();
    message.textContent = result.message;
    message.style.color = result.ok ? '#198765' : '#bd4b4b';
  } catch {
    message.textContent = 'Could not contact the server. Please try again.';
    message.style.color = '#bd4b4b';
  }
});
