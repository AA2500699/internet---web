(async () => {
  const user = await requireRole('employee');
  if (!user) return;

  const container = document.getElementById('requests');

  try {
    const { data } = await api('/requests/mine');

    if (data.length === 0) {
      container.innerHTML = '<p class="placeholder">You have not submitted any requests yet. <a href="new-request.html">Make one</a></p>';
      return;
    }

    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Details</th>
            <th>Dates</th>
            <th>Submitted</th>
            <th>Status</th>
            <th>HR comment</th>
          </tr>
        </thead>
        <tbody>
          ${data.map((r) => `
            <tr>
              <td>${esc(r.TYPE)}</td>
              <td class="pre-line">${esc(r.DETAILS)}</td>
              <td>${r.START_DATE ? `${formatDate(r.START_DATE)} &ndash; ${formatDate(r.END_DATE)}` : '-'}</td>
              <td>${formatDate(r.CREATED_AT)}</td>
              <td>${statusBadge(r.STATUS)}
                ${r.REVIEWED_AT ? `<div class="small">${formatDate(r.REVIEWED_AT)}</div>` : ''}</td>
              <td>${r.RECRUITER_COMMENT ? esc(r.RECRUITER_COMMENT) : '<span class="small">-</span>'}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    container.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
})();
