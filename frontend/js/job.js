(async () => {
  const user = await initPublicPage();
  const container = document.getElementById('job');
  const id = getParam('id');

  if (!id) {
    container.innerHTML = '<p class="placeholder error">No job selected.</p>';
    return;
  }

  try {
    const { data: job } = await api(`/jobs/${encodeURIComponent(id)}`);
    document.title = `${job.TITLE} | TalentBridge`;

    container.innerHTML = `
      <h1>${esc(job.TITLE)}</h1>
      <div class="meta">${esc(job.DEPARTMENT)} &middot; ${esc(job.LOCATION)} &middot; Posted ${formatDate(job.CREATED_AT)}</div>
      <div class="tags">
        <span class="tag">${esc(job.TYPE)}</span>
        ${job.SALARY_RANGE ? `<span class="tag">${esc(job.SALARY_RANGE)}</span>` : ''}
        ${statusBadge(job.STATUS)}
      </div>

      <h3>About the role</h3>
      <p class="pre-line">${esc(job.DESCRIPTION)}</p>

      ${job.REQUIREMENTS ? `<h3>Requirements</h3><p class="pre-line">${esc(job.REQUIREMENTS)}</p>` : ''}

      <div id="applyArea" style="margin-top: 28px;"></div>`;

    renderApplyArea(job, user);
  } catch (err) {
    container.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
})();

function renderApplyArea(job, user) {
  const area = document.getElementById('applyArea');
  const applyPage = `apply.html?jobId=${encodeURIComponent(job.ID)}`;

  if (job.STATUS !== 'open') {
    area.innerHTML = '<div class="alert alert-info">This job is closed and no longer accepts applications.</div>';
    return;
  }

  if (!user) {
    // 1a. Not logged in: go to login, then come back to the apply form
    area.innerHTML = `
      <a class="btn btn-accent" href="login.html?next=${encodeURIComponent(applyPage)}">Apply now</a>
      <span class="small">&nbsp; You will be asked to log in or sign up first.</span>`;
    return;
  }

  if (user.role === 'client') {
    area.innerHTML = `<a class="btn btn-accent" href="${applyPage}">Apply now</a>`;
    return;
  }

  area.innerHTML = `<div class="alert alert-info">Only job seeker accounts can apply. You are logged in as ${esc(user.role)}.</div>`;
}
