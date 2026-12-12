const {
    cleanText,
    validateLength,
    isValidDate,
    isValidPhone
} = require('./validators');

// Shared by "Convert to employee" and "Add employee".
// Returns either { error } or { employee }.
const validateEmployeeInput = (body) => {
    const employee = {
        position: cleanText(body.position),
        department: cleanText(body.department),
        salary: Number(body.salary),
        hireDate: cleanText(body.hireDate),
        phone: cleanText(body.phone)
    };

    const error =
        validateLength(employee.position, 'Position', 2, 100) ||
        validateLength(employee.department, 'Department', 2, 100) ||
        (body.salary === undefined || body.salary === '' || !Number.isFinite(employee.salary)
            ? 'Salary must be a number' : null) ||
        (employee.salary < 0 ? 'Salary cannot be negative' : null) ||
        (employee.salary > 99999999 ? 'Salary is too large' : null) ||
        (!isValidDate(employee.hireDate) ? 'Hire date must be a valid date (YYYY-MM-DD)' : null) ||
        (employee.phone && !isValidPhone(employee.phone) ? 'Phone number is not valid' : null);

    if (error) return { error };

    employee.salary = Math.round(employee.salary * 100) / 100;
    employee.phone = employee.phone || null;
    return { employee };
};

module.exports = { validateEmployeeInput };
