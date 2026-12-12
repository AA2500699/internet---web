const form = document.getElementById('accountForm');
const formAlert = document.getElementById('formAlert');
const nameInput = document.getElementById('name');
const emailInput = document.getElementById('email');
let currentUser = null;

(async () => {
  currentUser = await requireRole(); // any logged-in role
  if (!currentUser) return;
  nameInput.value = currentUser.username;
  emailInput.value = currentUser.email;
})();

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  clearAlert(formAlert);

  const username = nameInput.value.trim();
  const email = emailInput.value.trim();
  const newPassword = document.getElementById('newPassword').value;
  const currentPassword = document.getElementById('currentPassword').value;
  const emailChanged = email.toLowerCase() !== currentUser.email;
  let valid = true;

  if (username.length < 2) {
    setFieldError('name', 'Name must be at least 2 characters');
    valid = false;
  }
  if (!EMAIL_PATTERN.test(email)) {
    setFieldError('email', 'Enter a valid email');
    valid = false;
  }
  if (newPassword && !STRONG_PASSWORD.test(newPassword)) {
    setFieldError('newPassword', '8+ chars with upper, lower, number and special character');
    valid = false;
  }
  if ((emailChanged || newPassword) && !currentPassword) {
    setFieldError('currentPassword', 'Enter your current password to change email or password');
    valid = false;
  }
  if (!valid) return;

  const body = { username, email };
  if (newPassword) body.newPassword = newPassword;
  if (currentPassword) body.currentPassword = currentPassword;

  try {
    const data = await api('/users/me', { method: 'PUT', body });
    currentUser = data.user;
    renderNav(currentUser);
    document.getElementById('newPassword').value = '';
    document.getElementById('currentPassword').value = '';
    showAlert(formAlert, data.message, 'success');
  } catch (err) {
    if (err.status === 401) setFieldError('currentPassword', err.message);
    else if (err.status === 409) setFieldError('email', err.message);
    else showAlert(formAlert, err.message);
  }
});
