const tableBox = document.getElementById('employeesTable');
const pageAlert = document.getElementById('pageAlert');
const filterInput = document.getElementById('filter');
const dialog = document.getElementById('employeeDialog');
const employeeForm = document.getElementById('employeeForm');
const employeeAlert = document.getElementById('employeeAlert');
const emailInput = document.getElementById('email');

let employees = [];
let editingId = null;

const FIELDS = {
  fullName: 'FULL_NAME', email: 'EMAIL', position: 'POSITION', department: 'DEPARTMENT',
  salary: 'SALARY', hireDate: 'HIRE_DATE', phone: 'PHONE'
};

async function loadEmployees() {
  try {
    const { data } = await api('/employees');
    employees = data;
    renderTable();
  } catch (err) {
    tableBox.innerHTML = `<p class="placeholder error">${esc(err.message)}</p>`;
  }
}

function renderTable() {
  const term = filterInput.value.trim().toLowerCase();
  const rows = employees.filter((e) =>
    [e.FULL_NAME, e.POSITION, e.DEPARTMENT, e.EMAIL].some((v) => String(v).toLowerCase().includes(term)));

  if (employees.length === 0) {
    tableBox.innerHTML = '<p class="placeholder">No employees yet.</p>';
    return;
  }
  if (rows.length === 0) {
    tableBox.innerHTML = '<p class="placeholder">No employees match your filter.</p>';
    return;
  }

  tableBox.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Position</th>
          <th>Department</th>
          <th>Salary</th>
          <th>Hire date</th>
          <th>Phone</th>
          <th>Account</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((e) => `
          <tr>
            <td><strong>${esc(e.FULL_NAME)}</strong><div class="small">${esc(e.EMAIL)}</div></td>
            <td>${esc(e.POSITION)}</td>
            <td>${esc(e.DEPARTMENT)}</td>
            <td>${formatMoney(e.SALARY)}</td>
            <td>${formatDate(e.HIRE_DATE)}</td>
            <td>${esc(e.PHONE || '-')}</td>
            <td>${e.HAS_ACCOUNT ? '<span class="badge badge-employee">Linked</span>' : '<span class="small">None</span>'}</td>
            <td class="actions">
              <button class="btn-sm btn-outline" data-action="edit" data-id="${e.ID}">Edit</button>
              <button class="btn-sm btn-danger" data-action="delete" data-id="${e.ID}">Delete</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

function openDialog(employee) {
  editingId = employee ? employee.ID : null;
  employeeForm.reset();
  clearFieldErrors(employeeForm);
  clearAlert(employeeAlert);

  document.getElementById('employeeDialogTitle').textContent = employee ? 'Edit employee' : 'Add employee';
  document.getElementById('employeeDialogHint').textContent = employee
    ? 'The email cannot be changed because it links the record to an account.'
    : 'If the email belongs to a TalentBridge account, that account becomes an employee account.';

  // Email is fixed after creation
  emailInput.disabled = Boolean(employee);

  if (employee) {
    Object.entries(FIELDS).forEach(([id, key]) => {
      document.getElementById(id).value = employee[key] ?? '';
    });
  }

  dialog.showModal();
}

tableBox.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;

  const employee = employees.find((x) => String(x.ID) === button.dataset.id);
  clearAlert(pageAlert);

  if (button.dataset.action === 'edit') {
    openDialog(employee);
    return;
  }

  const note = employee.HAS_ACCOUNT
    ? '\n\nTheir account goes back to a job seeker account and their requests are deleted.'
    : '\n\nTheir requests are deleted too.';
  if (!confirm(`Delete the employee record of ${employee.FULL_NAME}?${note}`)) return;

  try {
    const data = await api(`/employees/${employee.ID}`, { method: 'DELETE' });
    showAlert(pageAlert, data.message, 'success');
    await loadEmployees();
  } catch (err) {
    showAlert(pageAlert, err.message);
  }
});

employeeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors(employeeForm);
  clearAlert(employeeAlert);

  const body = {};
  Object.keys(FIELDS).forEach((id) => { body[id] = document.getElementById(id).value.trim(); });

  let valid = true;
  if (body.fullName.length < 2) { setFieldError('fullName', 'Required'); valid = false; }
  if (!editingId && !EMAIL_PATTERN.test(body.email)) { setFieldError('email', 'Enter a valid email'); valid = false; }
  if (body.position.length < 2) { setFieldError('position', 'Required'); valid = false; }
  if (body.department.length < 2) { setFieldError('department', 'Required'); valid = false; }
  if (body.salary === '' || Number(body.salary) < 0) { setFieldError('salary', 'Enter a salary of 0 or more'); valid = false; }
  if (!body.hireDate) { setFieldError('hireDate', 'Required'); valid = false; }
  if (!valid) return;

  const button = document.getElementById('saveEmployee');
  button.disabled = true;

  try {
    const data = editingId
      ? await api(`/employees/${editingId}`, { method: 'PUT', body })
      : await api('/employees', { method: 'POST', body });

    dialog.close();
    showAlert(pageAlert, data.message, 'success');
    await loadEmployees();
  } catch (err) {
    showAlert(employeeAlert, err.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('addBtn').addEventListener('click', () => openDialog(null));
document.getElementById('cancelEmployee').addEventListener('click', () => dialog.close());
filterInput.addEventListener('input', renderTable);

(async () => {
  const user = await requireRole('recruiter');
  if (!user) return;
  loadEmployees();
})();
