const { db } = require('../db');
const { cleanText, validateLength, toId, isValidDate } = require('../utils/validators');
const { REQUEST_TYPES, REQUEST_STATUSES } = require('../utils/constants');

// EMPLOYEE: submit a workplace request
const createRequest = async (req, res) => {
    const body = req.body || {};
    const type = cleanText(body.type);
    const details = cleanText(body.details);
    const startDate = cleanText(body.startDate);
    const endDate = cleanText(body.endDate);

    if (!REQUEST_TYPES.includes(type)) {
        return res.status(400).json({ message: `Type must be one of: ${REQUEST_TYPES.join(', ')}` });
    }

    const detailsError = validateLength(details, 'Details', 5, 2000);
    if (detailsError) {
        return res.status(400).json({ message: detailsError });
    }

    // Leave needs a start and end date
    if (type === 'Leave') {
        if (!isValidDate(startDate) || !isValidDate(endDate)) {
            return res.status(400).json({ message: 'Leave requests need a valid start and end date' });
        }
        if (endDate < startDate) {
            return res.status(400).json({ message: 'End date cannot be before start date' });
        }
    }

    try {
        const [employees] = await db.query('SELECT ID FROM EMPLOYEES WHERE USER_ID = ?', [req.user.id]);
        if (employees.length === 0) {
            return res.status(403).json({ message: 'No employee record found for this account' });
        }

        const [result] = await db.query(
            `INSERT INTO REQUESTS (EMPLOYEE_ID, TYPE, DETAILS, START_DATE, END_DATE)
             VALUES (?, ?, ?, ?, ?)`,
            [employees[0].ID, type, details,
                type === 'Leave' ? startDate : null,
                type === 'Leave' ? endDate : null]
        );

        return res.status(201).json({
            message: 'Request submitted successfully',
            data: { id: result.insertId, status: 'Pending' }
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// EMPLOYEE: my requests with status and recruiter comment
const getMyRequests = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT r.ID, r.TYPE, r.DETAILS, r.START_DATE, r.END_DATE, r.STATUS,
                    r.RECRUITER_COMMENT, r.REVIEWED_AT, r.CREATED_AT
             FROM REQUESTS AS r
             INNER JOIN EMPLOYEES AS e ON r.EMPLOYEE_ID = e.ID
             WHERE e.USER_ID = ?
             ORDER BY r.CREATED_AT DESC, r.ID DESC`,
            [req.user.id]
        );

        return res.status(200).json({ results: rows.length, data: rows });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: all requests, optional ?status=Pending
const listRequests = async (req, res) => {
    const status = cleanText(req.query.status);

    let query = `SELECT r.*, e.FULL_NAME, e.POSITION, e.DEPARTMENT, u.USERNAME AS REVIEWED_BY_NAME
                 FROM REQUESTS AS r
                 INNER JOIN EMPLOYEES AS e ON r.EMPLOYEE_ID = e.ID
                 LEFT JOIN USERS AS u ON r.REVIEWED_BY = u.ID`;
    const params = [];

    if (status) {
        if (!REQUEST_STATUSES.includes(status)) {
            return res.status(400).json({ message: 'Invalid status filter' });
        }
        query += ' WHERE r.STATUS = ?';
        params.push(status);
    }

    // Pending first, newest first
    query += ` ORDER BY (r.STATUS = 'Pending') DESC, r.CREATED_AT DESC, r.ID DESC`;

    try {
        const [rows] = await db.query(query, params);
        return res.status(200).json({ results: rows.length, data: rows });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: approve or reject a pending request
const reviewRequest = async (req, res) => {
    const id = toId(req.params.id);
    const status = cleanText((req.body || {}).status);
    const comment = cleanText((req.body || {}).comment);

    if (!id) {
        return res.status(400).json({ message: 'Invalid request ID' });
    }
    if (!['Approved', 'Rejected'].includes(status)) {
        return res.status(400).json({ message: 'Status must be Approved or Rejected' });
    }

    const commentError = validateLength(comment, 'Comment', 0, 500);
    if (commentError) {
        return res.status(400).json({ message: commentError });
    }

    try {
        // "AND STATUS = 'Pending'" means a request can only be decided once
        const [result] = await db.query(
            `UPDATE REQUESTS
             SET STATUS = ?, RECRUITER_COMMENT = ?, REVIEWED_BY = ?, REVIEWED_AT = NOW()
             WHERE ID = ? AND STATUS = 'Pending'`,
            [status, comment || null, req.user.id, id]
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query('SELECT STATUS FROM REQUESTS WHERE ID = ?', [id]);
            if (rows.length === 0) {
                return res.status(404).json({ message: 'Request not found' });
            }
            return res.status(409).json({ message: `This request was already ${rows[0].STATUS.toLowerCase()}` });
        }

        return res.status(200).json({ message: `Request ${status.toLowerCase()}` });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

module.exports = {
    createRequest,
    getMyRequests,
    listRequests,
    reviewRequest
};
