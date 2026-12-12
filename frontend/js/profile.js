(async () => {
  const user = await requireRole('employee');
  if (!user) return;

  document.getElementById('welcome').textContent = `Welcome, ${user.username}`;

  const record = document.getElementById('record');
  const recent = document.getElementById('recentRequests');

  try {
    const { data: e } = await api('/employees/me');

    const field = (label, value) => `
      <div><div class="label">${label}</div><div class="value">${value}</div></div>`;

    record.innerHTML = `
      <h2>${esc(e.FULL_NAME)}</h2>
      <div class="profile-grid">
        ${field('Position', esc(e.POSITION))}
        ${field('Department', esc(e.DEPARTMENT))}
        ${field('Hire date', formatDate(e.HIRE_DATE))}
        ${field('Monthly salary', formatMoney(e.SALARY))}
        ${field('Email', esc(e.EMAIL))}
        ${field('Phone', esc(e.PHONE || '-'))}
        ${e.HIRED_FOR ? field('Hired through', esc(e.HIRED_FOR)) : ''}
      </div>
      <p class="small" style="margin-top:16px;">To correct your record, contact HR.</p>`;
  } catch (err) {
    record.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }

  try {
    const { data } = await api('/requests/mine');

    if (data.length === 0) {
      recent.innerHTML = '<p class="placeholder">No requests yet.</p>';
      return;
    }

    recent.innerHTML = `
      <table>
        <thead><tr><th>Type</th><th>Submitted</th><th>Status</th></tr></thead>
        <tbody>
          ${data.slice(0, 3).map((r) => `
            <tr><td>${esc(r.TYPE)}</td><td>${formatDate(r.CREATED_AT)}</td><td>${statusBadge(r.STATUS)}</td></tr>`).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    recent.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
})();
