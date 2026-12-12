// ===== Shared helpers used by every page =====

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data || {};
  }
}

// fetch wrapper: always sends the cookie, sends JSON or FormData, throws ApiError
async function api(path, options = {}) {
  const opts = { method: 'GET', credentials: 'include', ...options };

  if (opts.body !== undefined && !(opts.body instanceof FormData)) {
    opts.headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    opts.body = JSON.stringify(opts.body);
  }

  let res;
  try {
    res = await fetch(API + path, opts);
  } catch (err) {
    throw new ApiError('Cannot connect to server. Is the backend running?', 0);
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

// Returns the logged-in user, or null when not logged in
async function getCurrentUser() {
  try {
    const data = await api('/auth/me');
    return data.user;
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

// Where each role lands after login
const HOME_BY_ROLE = {
  client: 'applications.html',
  employee: 'profile.html',
  recruiter: 'dashboard.html'
};

const NAV_LINKS = {
  guest: [
    ['jobs.html', 'Jobs'],
    ['login.html', 'Login'],
    ['signup.html', 'Sign Up']
  ],
  client: [
    ['jobs.html', 'Jobs'],
    ['applications.html', 'My Applications'],
    ['account.html', 'Account']
  ],
  employee: [
    ['profile.html', 'My Profile'],
    ['new-request.html', 'New Request'],
    ['my-requests.html', 'My Requests'],
    ['jobs.html', 'Jobs'],
    ['account.html', 'Account']
  ],
  recruiter: [
    ['dashboard.html', 'Dashboard'],
    ['manage-jobs.html', 'Jobs'],
    ['applicants.html', 'Applicants'],
    ['employees.html', 'Employees'],
    ['requests.html', 'Requests'],
    ['account.html', 'Account']
  ]
};

function currentPage() {
  return window.location.pathname.split('/').pop() || 'index.html';
}

function renderNav(user) {
  const nav = document.getElementById('nav');
  if (!nav) return;

  const links = NAV_LINKS[user ? user.role : 'guest'];
  const page = currentPage();

  nav.innerHTML = `
    <a class="brand" href="index.html">Talent<span>Bridge</span></a>
    <button class="nav-toggle" type="button" aria-label="Menu">&#9776;</button>
    <div class="nav-links">
      ${links.map(([href, label]) =>
        `<a href="${href}" class="${href === page ? 'active' : ''}">${label}</a>`).join('')}
      ${user ? `
        <span class="nav-user">${esc(user.username)} (${esc(user.role)})</span>
        <button class="link-btn" id="logoutBtn" type="button">Logout</button>` : ''}
    </div>`;

  nav.querySelector('.nav-toggle').addEventListener('click', () => nav.classList.toggle('open'));

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await api('/auth/logout', { method: 'POST' }).catch(() => {});
      window.location.href = 'login.html';
    });
  }
}

// Public pages: show the nav for whoever is visiting
async function initPublicPage() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch (err) {
    user = null; // backend down: still show the page
  }
  renderNav(user);
  return user;
}

// Protected pages: redirect to login (or to the right home) when needed.
// The server checks the role again on every request; this is only for UX.
async function requireRole(...roles) {
  let user;
  try {
    user = await getCurrentUser();
  } catch (err) {
    renderNav(null);
    showPageError(err.message);
    return null;
  }

  if (!user) {
    const next = currentPage() + window.location.search;
    window.location.href = `login.html?next=${encodeURIComponent(next)}`;
    return null;
  }

  if (roles.length && !roles.includes(user.role)) {
    window.location.href = HOME_BY_ROLE[user.role] || 'index.html';
    return null;
  }

  renderNav(user);
  return user;
}

// Only allow redirects to our own pages (blocks open redirects like //evil.com)
function safeNext(next) {
  if (!next) return null;
  return /^[a-z0-9-]+\.html(\?[a-zA-Z0-9=&%_-]*)?$/.test(next) ? next : null;
}

function showPageError(message) {
  const main = document.querySelector('main');
  if (main) main.innerHTML = `<div class="alert alert-error">${esc(message)}</div>`;
}

// type: 'error' | 'success' | 'info'
function showAlert(el, message, type = 'error') {
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.innerHTML = esc(message);
}

function clearAlert(el) {
  if (!el) return;
  el.className = 'alert';
  el.innerHTML = '';
}

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const group = input ? input.closest('.input-group') : null;
  const span = group ? group.querySelector('.field-error') : null;
  if (group) group.classList.toggle('invalid', Boolean(message));
  if (span) span.textContent = message || '';
}

function clearFieldErrors(form) {
  form.querySelectorAll('.input-group').forEach((g) => g.classList.remove('invalid'));
  form.querySelectorAll('.field-error').forEach((s) => { s.textContent = ''; });
}

function statusBadge(status) {
  const slug = String(status || '').toLowerCase().replace(/\s+/g, '-');
  return `<span class="badge badge-${esc(slug)}">${esc(status)}</span>`;
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return esc(value);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatMoney(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-';
}

function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

// Same rules as the backend
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const APPLICATION_STATUSES = ['Submitted', 'Under Review', 'Interview', 'Accepted', 'Rejected'];
const JOB_TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract'];

// Job card used on the home page and the jobs list
function jobCard(job) {
  return `
    <div class="job-card">
      <h3>${esc(job.TITLE)}</h3>
      <div class="meta">${esc(job.DEPARTMENT)} &middot; ${esc(job.LOCATION)}</div>
      <div class="tags">
        <span class="tag">${esc(job.TYPE)}</span>
        ${job.SALARY_RANGE ? `<span class="tag">${esc(job.SALARY_RANGE)}</span>` : ''}
      </div>
      <div class="small">Posted ${formatDate(job.CREATED_AT)}</div>
      <a class="btn btn-sm" href="job.html?id=${encodeURIComponent(job.ID)}">View details</a>
    </div>`;
}
