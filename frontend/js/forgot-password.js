const form = document.getElementById('forgotForm');
const formAlert = document.getElementById('formAlert');
const devLink = document.getElementById('devLink');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  clearAlert(formAlert);
  devLink.classList.add('hidden');

  const email = document.getElementById('email').value.trim();
  if (!EMAIL_PATTERN.test(email)) {
    setFieldError('email', 'Enter a valid email');
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;

  try {
    const data = await api('/auth/forgot-password', { method: 'POST', body: { email } });
    showAlert(formAlert, data.message, 'success');

    // Development only: there is no email service, so the backend sends the
    // token back and we show the link here. In production it would be emailed.
    if (data.devResetToken) {
      devLink.innerHTML = `<strong>Development mode:</strong> no email is sent.
        <a href="reset-password.html?token=${encodeURIComponent(data.devResetToken)}">Open your reset link</a>`;
      devLink.classList.remove('hidden');
    }
  } catch (err) {
    showAlert(formAlert, err.message);
  } finally {
    button.disabled = false;
  }
});

initPublicPage();
