(async () => {
  const user = await requireRole('client', 'employee');
  if (!user) return;

  const container = document.getElementById('applications');

  try {
    const { data } = await api('/applications/mine');

    if (data.length === 0) {
      container.innerHTML = `<p class="placeholder">You have not applied for any job yet.
        <a href="jobs.html">Browse open jobs</a></p>`;
      return;
    }

    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Job</th>
            <th>Department</th>
            <th>Applied on</th>
            <th>Last update</th>
            <th>Status</th>
            <th>My CV</th>
          </tr>
        </thead>
        <tbody>
          ${data.map((a) => `
            <tr>
              <td><a href="job.html?id=${encodeURIComponent(a.JOB_ID)}">${esc(a.TITLE)}</a>
                ${a.JOB_STATUS === 'closed' ? '<div class="small">Job closed</div>' : ''}</td>
              <td>${esc(a.DEPARTMENT)}</td>
              <td>${formatDate(a.CREATED_AT)}</td>
              <td>${formatDate(a.UPDATED_AT)}</td>
              <td>${statusBadge(a.STATUS)}</td>
              <td><a href="${API}/applications/${encodeURIComponent(a.ID)}/cv">Download</a></td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    container.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
})();
