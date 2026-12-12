const form = document.getElementById('resetForm');
const formAlert = document.getElementById('formAlert');
const token = getParam('token');

if (!token || !/^[a-f0-9]{64}$/.test(token)) {
  showAlert(formAlert, 'This reset link is invalid. Please request a new one.');
  form.querySelector('button[type="submit"]').disabled = true;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  clearAlert(formAlert);

  const password = document.getElementById('password').value;
  const confirm = document.getElementById('confirm').value;
  let valid = true;

  if (!STRONG_PASSWORD.test(password)) {
    setFieldError('password', 'Password does not meet the rules above');
    valid = false;
  }
  if (password !== confirm) {
    setFieldError('confirm', 'Passwords do not match');
    valid = false;
  }
  if (!valid) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;

  try {
    await api('/auth/reset-password', { method: 'POST', body: { token, password } });
    window.location.href = 'login.html?reset=1';
  } catch (err) {
    showAlert(formAlert, err.message);
    button.disabled = false;
  }
});

initPublicPage();
