const form = document.getElementById('requestForm');
const formAlert = document.getElementById('formAlert');
const typeSelect = document.getElementById('type');
const leaveDates = document.getElementById('leaveDates');
const detailsHint = document.getElementById('detailsHint');

const HINTS = {
  Leave: 'Give a short reason for your leave.',
  Equipment: 'Which equipment do you need, and why?',
  'Salary Certificate': 'Who is the certificate for? (e.g. bank, embassy)'
};

typeSelect.addEventListener('change', () => {
  leaveDates.classList.toggle('hidden', typeSelect.value !== 'Leave');
  detailsHint.textContent = HINTS[typeSelect.value] || 'Describe what you need.';
});

requireRole('employee');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  clearAlert(formAlert);

  const type = typeSelect.value;
  const details = document.getElementById('details').value.trim();
  const startDate = document.getElementById('startDate').value;
  const endDate = document.getElementById('endDate').value;
  let valid = true;

  if (!type) {
    setFieldError('type', 'Choose a request type');
    valid = false;
  }
  if (details.length < 5) {
    setFieldError('details', 'Details must be at least 5 characters');
    valid = false;
  }
  if (type === 'Leave') {
    if (!startDate) { setFieldError('startDate', 'Required'); valid = false; }
    if (!endDate) { setFieldError('endDate', 'Required'); valid = false; }
    if (startDate && endDate && endDate < startDate) {
      setFieldError('endDate', 'End date cannot be before start date');
      valid = false;
    }
  }
  if (!valid) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;

  try {
    await api('/requests', { method: 'POST', body: { type, details, startDate, endDate } });
    form.reset();
    leaveDates.classList.add('hidden');
    formAlert.className = 'alert alert-success';
    formAlert.innerHTML = 'Request submitted. Its status is <strong>Pending</strong>. <a href="my-requests.html">See my requests</a>';
  } catch (err) {
    showAlert(formAlert, err.message);
  } finally {
    button.disabled = false;
  }
});
