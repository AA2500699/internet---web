const searchInput = document.getElementById('search');
const typeSelect = document.getElementById('type');
const jobsContainer = document.getElementById('jobs');
const countText = document.getElementById('count');

JOB_TYPES.forEach((type) => {
  typeSelect.insertAdjacentHTML('beforeend', `<option value="${esc(type)}">${esc(type)}</option>`);
});

async function loadJobs() {
  const params = new URLSearchParams();
  const search = searchInput.value.trim();
  if (search) params.set('search', search);
  if (typeSelect.value) params.set('type', typeSelect.value);

  // Keep the search in the URL so it can be shared or refreshed
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : window.location.pathname);

  jobsContainer.innerHTML = '<p class="placeholder">Loading jobs...</p>';
  countText.textContent = '';

  try {
    const data = await api(`/jobs${query ? `?${query}` : ''}`);

    if (data.results === 0) {
      jobsContainer.innerHTML = '<p class="placeholder">No jobs match your search.</p>';
      return;
    }

    countText.textContent = `${data.results} open job${data.results === 1 ? '' : 's'}`;
    jobsContainer.innerHTML = data.data.map(jobCard).join('');
  } catch (err) {
    jobsContainer.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
}

document.getElementById('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  loadJobs();
});

typeSelect.addEventListener('change', loadJobs);

(async () => {
  await initPublicPage();
  searchInput.value = getParam('search') || '';
  typeSelect.value = JOB_TYPES.includes(getParam('type')) ? getParam('type') : '';
  loadJobs();
})();
