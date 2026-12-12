(async () => {
  const user = await requireRole('recruiter');
  if (!user) return;

  document.getElementById('welcome').textContent = `Welcome back, ${user.username}. Here is what needs your attention.`;

  try {
    const { data } = await api('/dashboard');

    document.getElementById('openJobs').textContent = data.openJobs;
    document.getElementById('newApplicants').textContent = data.newApplicants;
    document.getElementById('pendingRequests').textContent = data.pendingRequests;
    document.getElementById('employees').textContent = data.employees;

    const applicants = document.getElementById('recentApplicants');
    applicants.innerHTML = data.recentApplicants.length
      ? data.recentApplicants.map((a) => `
          <li>
            <span><strong>${esc(a.USERNAME)}</strong><br />
              <a class="small" href="applicants.html?jobId=${encodeURIComponent(a.JOB_ID)}">${esc(a.TITLE)}</a></span>
            <span class="small">${formatDate(a.CREATED_AT)}</span>
          </li>`).join('')
      : '<li class="small">No new applicants.</li>';

    const requests = document.getElementById('latestRequests');
    requests.innerHTML = data.latestPendingRequests.length
      ? data.latestPendingRequests.map((r) => `
          <li>
            <span><strong>${esc(r.FULL_NAME)}</strong><br /><span class="small">${esc(r.TYPE)}</span></span>
            <span class="small">${formatDate(r.CREATED_AT)}</span>
          </li>`).join('') + '<li><a href="requests.html?status=Pending">Review pending requests &rarr;</a></li>'
      : '<li class="small">No pending requests.</li>';
  } catch (err) {
    showPageError(err.message);
  }
})();
