const form = document.getElementById('signupForm');
const formAlert = document.getElementById('formAlert');
const next = safeNext(getParam('next'));

if (next) {
  document.getElementById('loginLink').href = `login.html?next=${encodeURIComponent(next)}`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  clearAlert(formAlert);

  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value; // never trim passwords
  const confirm = document.getElementById('confirm').value;
  let valid = true;

  if (name.length < 2) {
    setFieldError('name', 'Name must be at least 2 characters');
    valid = false;
  }
  if (!EMAIL_PATTERN.test(email)) {
    setFieldError('email', 'Enter a valid email');
    valid = false;
  }
  // Same rule as the backend: 8+ chars, upper, lower, number, special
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
    // backend expects "username", not "name"
    await api('/auth/register', { method: 'POST', body: { username: name, email, password } });
    // backend already set the login cookie
    window.location.href = next || 'jobs.html';
  } catch (err) {
    if (err.status === 409) setFieldError('email', err.message);
    else showAlert(formAlert, err.message);
    button.disabled = false;
  }
});

(async () => {
  const user = await initPublicPage();
  if (user) window.location.href = HOME_BY_ROLE[user.role] || 'index.html';
})();
