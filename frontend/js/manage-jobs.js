const tableBox = document.getElementById('jobsTable');
const pageAlert = document.getElementById('pageAlert');
const dialog = document.getElementById('jobDialog');
const jobForm = document.getElementById('jobForm');
const jobFormAlert = document.getElementById('jobFormAlert');
const typeSelect = document.getElementById('jobType');

let jobs = [];
let editingId = null; // null = new job

JOB_TYPES.forEach((t) => typeSelect.insertAdjacentHTML('beforeend', `<option value="${esc(t)}">${esc(t)}</option>`));

const FIELDS = ['title', 'department', 'location', 'salaryRange', 'description', 'requirements'];
const DB_KEYS = {
  title: 'TITLE', department: 'DEPARTMENT', location: 'LOCATION',
  salaryRange: 'SALARY_RANGE', description: 'DESCRIPTION', requirements: 'REQUIREMENTS'
};

async function loadJobs() {
  try {
    const data = await api('/jobs/manage');
    jobs = data.data;
    renderTable();
  } catch (err) {
    tableBox.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
}

function renderTable() {
  if (jobs.length === 0) {
    tableBox.innerHTML = '<p class="placeholder">No jobs yet. Click "Post a job" to add the first one.</p>';
    return;
  }

  tableBox.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Title</th>
          <th>Department</th>
          <th>Type</th>
          <th>Posted</th>
          <th>Status</th>
          <th>Applicants</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${jobs.map((j) => `
          <tr>
            <td><a href="job.html?id=${j.ID}">${esc(j.TITLE)}</a><div class="small">${esc(j.LOCATION)}</div></td>
            <td>${esc(j.DEPARTMENT)}</td>
            <td>${esc(j.TYPE)}</td>
            <td>${formatDate(j.CREATED_AT)}</td>
            <td>${statusBadge(j.STATUS)}</td>
            <td><a href="applicants.html?jobId=${j.ID}">${j.APPLICANT_COUNT} total</a>
              ${j.NEW_APPLICANTS ? `<div class="small">${j.NEW_APPLICANTS} new</div>` : ''}</td>
            <td class="actions">
              <button class="btn-sm btn-outline" data-action="edit" data-id="${j.ID}">Edit</button>
              <button class="btn-sm" data-action="toggle" data-id="${j.ID}">${j.STATUS === 'open' ? 'Close' : 'Reopen'}</button>
              <button class="btn-sm btn-danger" data-action="delete" data-id="${j.ID}">Delete</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

function openDialog(job) {
  editingId = job ? job.ID : null;
  jobForm.reset();
  clearFieldErrors(jobForm);
  clearAlert(jobFormAlert);
  document.getElementById('jobDialogTitle').textContent = job ? 'Edit job' : 'Post a job';

  if (job) {
    FIELDS.forEach((f) => { document.getElementById(f).value = job[DB_KEYS[f]] || ''; });
    typeSelect.value = job.TYPE;
  }

  dialog.showModal();
}

tableBox.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;

  const job = jobs.find((j) => String(j.ID) === button.dataset.id);
  if (!job) return;
  clearAlert(pageAlert);

  if (button.dataset.action === 'edit') {
    openDialog(job);
    return;
  }

  try {
    if (button.dataset.action === 'toggle') {
      const status = job.STATUS === 'open' ? 'closed' : 'open';
      const data = await api(`/jobs/${job.ID}/status`, { method: 'PATCH', body: { status } });
      showAlert(pageAlert, `${job.TITLE}: ${data.message}`, 'success');
    }

    if (button.dataset.action === 'delete') {
      const warning = job.APPLICANT_COUNT > 0
        ? `\n\nThis also deletes its ${job.APPLICANT_COUNT} application(s) and their CVs.`
        : '';
      if (!confirm(`Delete "${job.TITLE}"?${warning}`)) return;
      const data = await api(`/jobs/${job.ID}`, { method: 'DELETE' });
      showAlert(pageAlert, data.message, 'success');
    }

    await loadJobs();
  } catch (err) {
    showAlert(pageAlert, err.message);
  }
});

jobForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(jobForm);
  clearAlert(jobFormAlert);

  const body = { type: typeSelect.value };
  FIELDS.forEach((f) => { body[f] = document.getElementById(f).value.trim(); });

  let valid = true;
  if (body.title.length < 2) { setFieldError('title', 'Required (2+ characters)'); valid = false; }
  if (body.department.length < 2) { setFieldError('department', 'Required (2+ characters)'); valid = false; }
  if (body.location.length < 2) { setFieldError('location', 'Required (2+ characters)'); valid = false; }
  if (body.description.length < 10) { setFieldError('description', 'Required (10+ characters)'); valid = false; }
  if (!valid) return;

  const button = document.getElementById('saveJob');
  button.disabled = true;

  try {
    const data = editingId
      ? await api(`/jobs/${editingId}`, { method: 'PUT', body })
      : await api('/jobs', { method: 'POST', body });

    dialog.close();
    showAlert(pageAlert, data.message, 'success');
    await loadJobs();
  } catch (err) {
    showAlert(jobFormAlert, err.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('newJobBtn').addEventListener('click', () => openDialog(null));
document.getElementById('cancelJob').addEventListener('click', () => dialog.close());

(async () => {
  const user = await requireRole('recruiter');
  if (!user) return;
  await loadJobs();
  if (getParam('new') === '1') openDialog(null);
})();
