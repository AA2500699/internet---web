const tableBox = document.getElementById('requestsTable');
const pageAlert = document.getElementById('pageAlert');
const statusFilter = document.getElementById('statusFilter');

let requests = [];

async function loadRequests() {
  const status = statusFilter.value;
  history.replaceState(null, '', status ? `?status=${status}` : window.location.pathname);
  tableBox.innerHTML = '<p class="placeholder">Loading...</p>';

  try {
    const { data } = await api(`/requests${status ? `?status=${encodeURIComponent(status)}` : ''}`);
    requests = data;
    renderTable();
  } catch (err) {
    tableBox.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
}

function decisionCell(r) {
  if (r.STATUS !== 'Pending') {
    return `${r.RECRUITER_COMMENT ? `<div>${esc(r.RECRUITER_COMMENT)}</div>` : ''}
      <div class="small">By ${esc(r.REVIEWED_BY_NAME || 'HR')} on ${formatDate(r.REVIEWED_AT)}</div>`;
  }

  return `
    <div class="input-group" style="margin-bottom:8px">
      <input type="text" id="comment-${r.ID}" maxlength="500" placeholder="Comment (optional)" />
    </div>
    <div class="actions">
      <button class="btn-sm btn-success" data-id="${r.ID}" data-status="Approved">Approve</button>
      <button class="btn-sm btn-danger" data-id="${r.ID}" data-status="Rejected">Reject</button>
    </div>`;
}

function renderTable() {
  if (requests.length === 0) {
    tableBox.innerHTML = '<p class="placeholder">No requests found.</p>';
    return;
  }

  tableBox.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Employee</th>
          <th>Type</th>
          <th>Details</th>
          <th>Dates</th>
          <th>Submitted</th>
          <th>Status</th>
          <th style="min-width:230px">Decision</th>
        </tr>
      </thead>
      <tbody>
        ${requests.map((r) => `
          <tr>
            <td><strong>${esc(r.FULL_NAME)}</strong><div class="small">${esc(r.POSITION)}, ${esc(r.DEPARTMENT)}</div></td>
            <td>${esc(r.TYPE)}</td>
            <td class="pre-line">${esc(r.DETAILS)}</td>
            <td>${r.START_DATE ? `${formatDate(r.START_DATE)} &ndash; ${formatDate(r.END_DATE)}` : '-'}</td>
            <td>${formatDate(r.CREATED_AT)}</td>
            <td>${statusBadge(r.STATUS)}</td>
            <td>${decisionCell(r)}</td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

tableBox.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-status]');
  if (!button) return;

  const id = button.dataset.id;
  const status = button.dataset.status;
  const comment = document.getElementById(`comment-${id}`).value.trim();
  clearAlert(pageAlert);

  button.closest('.actions').querySelectorAll('button').forEach((b) => { b.disabled = true; });

  try {
    const data = await api(`/requests/${id}`, { method: 'PATCH', body: { status, comment } });
    showAlert(pageAlert, data.message, 'success');
    await loadRequests();
  } catch (err) {
    showAlert(pageAlert, err.message);
    await loadRequests();
  }
});

statusFilter.addEventListener('change', loadRequests);

(async () => {
  const user = await requireRole('recruiter');
  if (!user) return;
  const fromUrl = getParam('status');
  if (['Pending', 'Approved', 'Rejected'].includes(fromUrl)) statusFilter.value = fromUrl;
  loadRequests();
})();
