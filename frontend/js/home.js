(async () => {
  const user = await initPublicPage();

  // Logged-in users do not need the sign-up button
  if (user) {
    const btn = document.getElementById('heroSignup');
    btn.textContent = 'Go to my page';
    btn.href = HOME_BY_ROLE[user.role] || 'jobs.html';
  }

  const container = document.getElementById('latestJobs');
  try {
    const data = await api('/jobs');
    const jobs = data.data.slice(0, 3);

    container.innerHTML = jobs.length
      ? jobs.map(jobCard).join('')
      : '<p class="placeholder">No open jobs right now. Please check back soon.</p>';
  } catch (err) {
    container.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
})();
