const { db } = require('../db');
const { cleanText, normalizeEmail, validateEmail, validateLength, toId } = require('../utils/validators');
const { validateEmployeeInput } = require('../utils/employeeInput');

// RECRUITER: all employee records
const listEmployees = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT e.*, (e.USER_ID IS NOT NULL) AS HAS_ACCOUNT
             FROM EMPLOYEES AS e
             ORDER BY e.FULL_NAME`
        );

        return res.status(200).json({
            status: 'success',
            results: rows.length,
            data: rows.map((row) => ({ ...row, HAS_ACCOUNT: Boolean(row.HAS_ACCOUNT) }))
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: add an employee record by hand.
// If the email belongs to a client account, that account is linked and
// becomes an employee account (in the same transaction).
const createEmployee = async (req, res) => {
    const body = req.body || {};
    const fullName = cleanText(body.fullName);
    const email = normalizeEmail(body.email);

    const basicError = validateLength(fullName, 'Full name', 2, 100) || validateEmail(email);
    if (basicError) {
        return res.status(400).json({ message: basicError });
    }

    const { error, employee } = validateEmployeeInput(body);
    if (error) {
        return res.status(400).json({ message: error });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [sameEmail] = await connection.query('SELECT ID FROM EMPLOYEES WHERE EMAIL = ?', [email]);
        if (sameEmail.length > 0) {
            await connection.rollback();
            return res.status(409).json({ message: 'An employee with this email already exists' });
        }

        const [users] = await connection.query('SELECT ID, ROLE FROM USERS WHERE EMAIL = ? FOR UPDATE', [email]);
        let userId = null;

        if (users.length > 0) {
            if (users[0].ROLE === 'recruiter') {
                await connection.rollback();
                return res.status(400).json({ message: 'A recruiter account cannot be an employee record' });
            }
            if (users[0].ROLE === 'employee') {
                await connection.rollback();
                return res.status(409).json({ message: 'This account is already an employee' });
            }
            userId = users[0].ID;
        }

        const [result] = await connection.query(
            `INSERT INTO EMPLOYEES (USER_ID, FULL_NAME, EMAIL, PHONE, POSITION, DEPARTMENT, SALARY, HIRE_DATE)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, fullName, email, employee.phone, employee.position,
                employee.department, employee.salary, employee.hireDate]
        );

        if (userId) {
            await connection.query(`UPDATE USERS SET ROLE = 'employee' WHERE ID = ?`, [userId]);
        }

        await connection.commit();

        return res.status(201).json({
            message: userId
                ? 'Employee added and linked to the existing account'
                : 'Employee added (no TalentBridge account uses this email yet)',
            data: { id: result.insertId, linkedAccount: Boolean(userId) }
        });
    } catch (error) {
        await connection.rollback();
        return res.status(500).json({ message: 'Database error, nothing was saved' });
    } finally {
        connection.release();
    }
};

// RECRUITER: edit an employee record (email stays the same: it links the account)
const updateEmployee = async (req, res) => {
    const id = toId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const body = req.body || {};
    const fullName = cleanText(body.fullName);

    const nameError = validateLength(fullName, 'Full name', 2, 100);
    if (nameError) {
        return res.status(400).json({ message: nameError });
    }

    const { error, employee } = validateEmployeeInput(body);
    if (error) {
        return res.status(400).json({ message: error });
    }

    try {
        const [result] = await db.query(
            `UPDATE EMPLOYEES
             SET FULL_NAME = ?, PHONE = ?, POSITION = ?, DEPARTMENT = ?, SALARY = ?, HIRE_DATE = ?
             WHERE ID = ?`,
            [fullName, employee.phone, employee.position, employee.department,
                employee.salary, employee.hireDate, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        return res.status(200).json({ message: 'Employee updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: delete an employee record. Their requests are deleted (FK cascade)
// and a linked account goes back to being a client account.
const deleteEmployee = async (req, res) => {
    const id = toId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.query('SELECT USER_ID FROM EMPLOYEES WHERE ID = ? FOR UPDATE', [id]);
        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Employee not found' });
        }

        await connection.query('DELETE FROM EMPLOYEES WHERE ID = ?', [id]);

        if (rows[0].USER_ID) {
            await connection.query(
                `UPDATE USERS SET ROLE = 'client' WHERE ID = ? AND ROLE = 'employee'`,
                [rows[0].USER_ID]
            );
        }

        await connection.commit();
        return res.status(200).json({ message: 'Employee deleted successfully' });
    } catch (error) {
        await connection.rollback();
        return res.status(500).json({ message: 'Database error, nothing was deleted' });
    } finally {
        connection.release();
    }
};

// EMPLOYEE: my own record
const getMyRecord = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT e.ID, e.FULL_NAME, e.EMAIL, e.PHONE, e.POSITION, e.DEPARTMENT,
                    e.SALARY, e.HIRE_DATE, j.TITLE AS HIRED_FOR
             FROM EMPLOYEES AS e
             LEFT JOIN APPLICATIONS AS a ON e.APPLICATION_ID = a.ID
             LEFT JOIN JOBS AS j ON a.JOB_ID = j.ID
             WHERE e.USER_ID = ?`,
            [req.user.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'No employee record found for this account' });
        }

        return res.status(200).json({ data: rows[0] });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

module.exports = {
    listEmployees,
    createEmployee,
    updateEmployee,
    deleteEmployee,
    getMyRecord
};
