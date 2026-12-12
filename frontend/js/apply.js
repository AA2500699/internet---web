const form = document.getElementById('applyForm');
const formAlert = document.getElementById('formAlert');
const jobTitle = document.getElementById('jobTitle');
const coverLetter = document.getElementById('coverLetter');
const cvInput = document.getElementById('cv');
const jobId = getParam('jobId');
const MAX_CV = 2 * 1024 * 1024;

coverLetter.addEventListener('input', () => {
  document.getElementById('charCount').textContent = coverLetter.value.length;
});

function showAlreadyApplied() {
  form.classList.add('hidden');
  formAlert.className = 'alert alert-info';
  formAlert.innerHTML = 'You have already applied for this job. <a href="applications.html">See My Applications</a>';
}

(async () => {
  const user = await requireRole('client');
  if (!user) return;

  if (!jobId) {
    jobTitle.textContent = '';
    form.classList.add('hidden');
    showAlert(formAlert, 'No job selected. Please choose a job from the jobs list.');
    return;
  }

  try {
    const [{ data: job }, mine] = await Promise.all([
      api(`/jobs/${encodeURIComponent(jobId)}`),
      api('/applications/mine')
    ]);

    jobTitle.innerHTML = `<strong>${esc(job.TITLE)}</strong> &middot; ${esc(job.DEPARTMENT)} &middot; ${esc(job.LOCATION)}`;

    if (job.STATUS !== 'open') {
      form.classList.add('hidden');
      showAlert(formAlert, 'This job is closed and no longer accepts applications.', 'info');
      return;
    }

    if (mine.data.some((a) => String(a.JOB_ID) === String(job.ID))) {
      showAlreadyApplied();
    }
  } catch (err) {
    form.classList.add('hidden');
    jobTitle.textContent = '';
    showAlert(formAlert, err.message);
  }
})();

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  clearAlert(formAlert);

  const text = coverLetter.value.trim();
  const file = cvInput.files[0];
  let valid = true;

  // 5b. Required fields are highlighted
  if (text.length < 20) {
    setFieldError('coverLetter', 'Cover letter must be at least 20 characters');
    valid = false;
  }

  // 5a. PDF only, 2 MB max (the server checks this again)
  if (!file) {
    setFieldError('cv', 'Please choose your CV');
    valid = false;
  } else if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) {
    setFieldError('cv', 'The CV must be a PDF file');
    valid = false;
  } else if (file.size > MAX_CV) {
    setFieldError('cv', 'The CV must be 2 MB or smaller');
    valid = false;
  }

  if (!valid) return;

  const body = new FormData();
  body.append('coverLetter', text);
  body.append('cv', file);

  const button = document.getElementById('submitBtn');
  button.disabled = true;
  button.textContent = 'Submitting...';

  try {
    await api(`/jobs/${encodeURIComponent(jobId)}/apply`, { method: 'POST', body });

    form.classList.add('hidden');
    formAlert.className = 'alert alert-success';
    formAlert.innerHTML = 'Your application was submitted. Its status is <strong>Submitted</strong>. '
      + '<a href="applications.html">Go to My Applications</a>';
  } catch (err) {
    if (err.data.code === 'ALREADY_APPLIED') {
      showAlreadyApplied();
    } else if (err.data.code === 'JOB_CLOSED') {
      form.classList.add('hidden');
      showAlert(formAlert, err.message, 'info');
    } else if (err.data.field) {
      setFieldError(err.data.field, err.message);
    } else {
      showAlert(formAlert, err.message);
    }
    button.disabled = false;
    button.textContent = 'Submit application';
  }
});
