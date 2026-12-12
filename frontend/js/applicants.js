const jobSelect = document.getElementById('jobSelect');
const tableBox = document.getElementById('applicants');
const pageAlert = document.getElementById('pageAlert');
const dialog = document.getElementById('convertDialog');
const convertForm = document.getElementById('convertForm');
const convertAlert = document.getElementById('convertAlert');

let applicants = [];
let currentJob = null;
let convertingId = null;

async function loadJobsList() {
  const { data } = await api('/jobs/manage');

  if (data.length === 0) {
    jobSelect.innerHTML = '<option value="">No jobs yet</option>';
    return;
  }

  jobSelect.innerHTML = '<option value="">Choose a job...</option>' + data.map((j) =>
    `<option value="${j.ID}">${esc(j.TITLE)} (${j.APPLICANT_COUNT})${j.STATUS === 'closed' ? ' - closed' : ''}</option>`
  ).join('');
}

async function loadApplicants() {
  const jobId = jobSelect.value;
  history.replaceState(null, '', jobId ? `?jobId=${jobId}` : window.location.pathname);

  if (!jobId) {
    tableBox.innerHTML = '<p class="placeholder">Choose a job to see its applicants.</p>';
    return;
  }

  tableBox.innerHTML = '<p class="placeholder">Loading...</p>';

  try {
    const data = await api(`/jobs/${encodeURIComponent(jobId)}/applicants`);
    applicants = data.data;
    currentJob = data.job;
    renderTable();
  } catch (err) {
    tableBox.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
}

function statusSelect(a) {
  return `<select class="status-select" data-id="${a.ID}" aria-label="Status">
    ${APPLICATION_STATUSES.map((s) => `<option ${s === a.STATUS ? 'selected' : ''}>${s}</option>`).join('')}
  </select>`;
}

function renderTable() {
  if (applicants.length === 0) {
    tableBox.innerHTML = '<p class="placeholder">Nobody has applied for this job yet.</p>';
    return;
  }

  tableBox.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Applicant</th>
          <th>Applied on</th>
          <th>Cover letter</th>
          <th>CV</th>
          <th>Status</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        ${applicants.map((a) => `
          <tr>
            <td><strong>${esc(a.USERNAME)}</strong><div class="small">${esc(a.EMAIL)}</div></td>
            <td>${formatDate(a.CREATED_AT)}</td>
            <td><details><summary>Read</summary><p>${esc(a.COVER_LETTER)}</p></details></td>
            <td><a href="${API}/applications/${a.ID}/cv">Download</a></td>
            <td style="min-width:150px">${statusSelect(a)}</td>
            <td>${actionCell(a)}</td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

// 1a. The convert button only shows for Accepted applicants who are not employees yet
function actionCell(a) {
  if (a.IS_EMPLOYEE) return '<span class="badge badge-employee">Employee</span>';
  if (a.STATUS === 'Accepted' && a.ROLE === 'client') {
    return `<button class="btn-sm btn-success" data-convert="${a.ID}">Convert to employee</button>`;
  }
  return '';
}

tableBox.addEventListener('change', async (e) => {
  const select = e.target.closest('select.status-select');
  if (!select) return;

  const a = applicants.find((x) => String(x.ID) === select.dataset.id);
  const previous = a.STATUS;
  clearAlert(pageAlert);
  select.disabled = true;

  try {
    await api(`/applications/${a.ID}/status`, { method: 'PATCH', body: { status: select.value } });
    a.STATUS = select.value;
    showAlert(pageAlert, `${a.USERNAME}: status changed to ${a.STATUS}`, 'success');
    renderTable();
  } catch (err) {
    select.value = previous;
    select.disabled = false;
    showAlert(pageAlert, err.message);
  }
});

tableBox.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-convert]');
  if (!button) return;

  const a = applicants.find((x) => String(x.ID) === button.dataset.convert);
  convertingId = a.ID;
  convertForm.reset();
  clearFieldErrors(convertForm);
  clearAlert(convertAlert);

  document.getElementById('convertName').textContent = `${a.USERNAME} (${a.EMAIL}) - hired for ${currentJob.TITLE}`;
  document.getElementById('position').value = currentJob.TITLE;
  document.getElementById('hireDate').value = new Date().toISOString().slice(0, 10);
  dialog.showModal();
});

convertForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(convertForm);
  clearAlert(convertAlert);

  const body = {
    position: document.getElementById('position').value.trim(),
    department: document.getElementById('department').value.trim(),
    salary: document.getElementById('salary').value,
    hireDate: document.getElementById('hireDate').value,
    phone: document.getElementById('phone').value.trim()
  };

  let valid = true;
  if (body.position.length < 2) { setFieldError('position', 'Required'); valid = false; }
  if (body.department.length < 2) { setFieldError('department', 'Required'); valid = false; }
  if (body.salary === '' || Number(body.salary) < 0) { setFieldError('salary', 'Enter a salary of 0 or more'); valid = false; }
  if (!body.hireDate) { setFieldError('hireDate', 'Required'); valid = false; }
  if (!valid) return;

  const button = document.getElementById('confirmConvert');
  button.disabled = true;

  try {
    const data = await api(`/applications/${convertingId}/convert`, { method: 'POST', body });
    dialog.close();
    showAlert(pageAlert, data.message, 'success');
    await loadApplicants();
  } catch (err) {
    showAlert(convertAlert, err.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('cancelConvert').addEventListener('click', () => dialog.close());
jobSelect.addEventListener('change', loadApplicants);

(async () => {
  const user = await requireRole('recruiter');
  if (!user) return;

  try {
    await loadJobsList();
  } catch (err) {
    showAlert(pageAlert, err.message);
    return;
  }

  const fromUrl = getParam('jobId');
  if (fromUrl && jobSelect.querySelector(`option[value="${CSS.escape(fromUrl)}"]`)) {
    jobSelect.value = fromUrl;
    loadApplicants();
  }
})();
