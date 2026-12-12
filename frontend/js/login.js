const form = document.getElementById('loginForm');
const formAlert = document.getElementById('formAlert');
const next = safeNext(getParam('next'));

// Keep "next" when switching to sign up
if (next) {
  document.getElementById('signupLink').href = `signup.html?next=${encodeURIComponent(next)}`;
  showAlert(formAlert, 'Please log in or sign up to continue.', 'info');
}

if (getParam('reset') === '1') {
  showAlert(formAlert, 'Password updated. You can now log in.', 'success');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  clearAlert(formAlert);

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value; // never trim passwords
  let valid = true;

  if (!EMAIL_PATTERN.test(email)) {
    setFieldError('email', 'Enter a valid email');
    valid = false;
  }
  if (!password) {
    setFieldError('password', 'Password is required');
    valid = false;
  }
  if (!valid) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;

  try {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    window.location.href = next || HOME_BY_ROLE[data.user.role] || 'index.html';
  } catch (err) {
    showAlert(formAlert, err.message);
    button.disabled = false;
  }
});

// Already logged in? Skip the form.
(async () => {
  const user = await initPublicPage();
  if (user) window.location.href = next || HOME_BY_ROLE[user.role] || 'index.html';
})();
