const { db } = require('../db');
const { cleanText, validateLength, toId } = require('../utils/validators');
const { APPLICATION_STATUSES } = require('../utils/constants');
const { validateEmployeeInput } = require('../utils/employeeInput');
const { isRealPdf, removeFile, cvPath } = require('../middlewares/uploadMiddleware');

// CLIENT: apply for a job with a cover letter and a PDF CV
// Route: POST /jobs/:id/apply  (multipart/form-data: coverLetter, cv)
const applyForJob = async (req, res) => {
    const uploadedPath = req.file ? req.file.path : null;

    // Any rejection below must also delete the uploaded file
    const reject = async (status, body) => {
        await removeFile(uploadedPath);
        return res.status(status).json(body);
    };

    const jobId = toId(req.params.id);
    if (!jobId) {
        return reject(400, { message: 'Invalid job ID' });
    }

    const coverLetter = cleanText((req.body || {}).coverLetter);
    const coverError = validateLength(coverLetter, 'Cover letter', 20, 5000);
    if (coverError) {
        return reject(400, { message: coverError, field: 'coverLetter' });
    }

    if (!req.file) {
        return reject(400, { message: 'Please attach your CV as a PDF file', field: 'cv' });
    }

    try {
        // The browser said "PDF"
        if (!(await isRealPdf(uploadedPath))) {
            return reject(400, { message: 'The file is not a valid PDF', field: 'cv' });
        }

        //The job may have been closed in the meantime
        const [jobs] = await db.query('SELECT STATUS FROM JOBS WHERE ID = ?', [jobId]);
        if (jobs.length === 0) {
            return reject(404, { message: 'Job not found' });
        }
        if (jobs[0].STATUS !== 'open') {
            return reject(409, { message: 'This job is closed and no longer accepts applications', code: 'JOB_CLOSED' });
        }

        const [result] = await db.query(
            `INSERT INTO APPLICATIONS (USER_ID, JOB_ID, COVER_LETTER, CV_FILE, STATUS)
             VALUES (?, ?, ?, ?, 'Submitted')`,
            [req.user.id, jobId, coverLetter, req.file.filename]
        );

        return res.status(201).json({
            message: 'Application submitted successfully',
            data: { id: result.insertId, status: 'Submitted' }
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return reject(409, { message: 'You have already applied for this job', code: 'ALREADY_APPLIED' });
        }
        return reject(500, { message: 'Database error' });
    }
};

// CLIENT / EMPLOYEE: my applications with their status
const getMyApplications = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT a.ID, a.JOB_ID, a.STATUS, a.CREATED_AT, a.UPDATED_AT,
                    j.TITLE, j.DEPARTMENT, j.LOCATION, j.STATUS AS JOB_STATUS
             FROM APPLICATIONS AS a
             INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
             WHERE a.USER_ID = ?
             ORDER BY a.CREATED_AT DESC, a.ID DESC`,
            [req.user.id]
        );

        return res.status(200).json({ results: rows.length, data: rows });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: applicants for one job
// Route: GET /jobs/:id/applicants
const getApplicantsForJob = async (req, res) => {
    const jobId = toId(req.params.id);
    if (!jobId) {
        return res.status(400).json({ message: 'Invalid job ID' });
    }

    try {
        const [jobs] = await db.query('SELECT ID, TITLE, STATUS FROM JOBS WHERE ID = ?', [jobId]);
        if (jobs.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }

        const [rows] = await db.query(
            `SELECT a.ID, a.STATUS, a.COVER_LETTER, a.CREATED_AT,
                    u.ID AS USER_ID, u.USERNAME, u.EMAIL, u.ROLE,
                    (e.ID IS NOT NULL) AS IS_EMPLOYEE
             FROM APPLICATIONS AS a
             INNER JOIN USERS AS u ON a.USER_ID = u.ID
             LEFT JOIN EMPLOYEES AS e ON e.USER_ID = u.ID
             WHERE a.JOB_ID = ?
             ORDER BY a.CREATED_AT DESC, a.ID DESC`,
            [jobId]
        );

        return res.status(200).json({
            job: jobs[0],
            results: rows.length,
            data: rows.map((row) => ({ ...row, IS_EMPLOYEE: Boolean(row.IS_EMPLOYEE) }))
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: change an application's status
const updateApplicationStatus = async (req, res) => {
    const id = toId(req.params.id);
    const status = cleanText((req.body || {}).status);

    if (!id) {
        return res.status(400).json({ message: 'Invalid application ID' });
    }
    if (!APPLICATION_STATUSES.includes(status)) {
        return res.status(400).json({ message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}` });
    }

    try {
        const [result] = await db.query('UPDATE APPLICATIONS SET STATUS = ? WHERE ID = ?', [status, id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Application not found' });
        }

        return res.status(200).json({ message: `Status changed to ${status}` });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER (any CV) or the CLIENT who uploaded it (own CV only)
const downloadCv = async (req, res) => {
    const id = toId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Invalid application ID' });
    }

    try {
        const [rows] = await db.query(
            `SELECT a.USER_ID, a.CV_FILE, u.USERNAME
             FROM APPLICATIONS AS a INNER JOIN USERS AS u ON a.USER_ID = u.ID
             WHERE a.ID = ?`,
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'Application not found' });
        }

        const application = rows[0];
        if (req.user.role !== 'recruiter' && application.USER_ID !== req.user.id) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const safeName = application.USERNAME.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'applicant';

        return res.download(cvPath(application.CV_FILE), `CV - ${safeName}.pdf`, (err) => {
            if (err && !res.headersSent) {
                res.status(404).json({ message: 'CV file not found' });
            }
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: turn an accepted applicant into an employee
// Creating the record and changing the role happen in ONE transaction,
// so either both succeed or neither does.
const convertToEmployee = async (req, res) => {
    const id = toId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Invalid application ID' });
    }

    const { error, employee } = validateEmployeeInput(req.body || {});
    if (error) {
        return res.status(400).json({ message: error });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // FOR UPDATE locks the rows so two clicks cannot convert twice
        const [rows] = await connection.query(
            `SELECT a.ID, a.STATUS, a.JOB_ID, u.ID AS USER_ID, u.USERNAME, u.EMAIL, u.ROLE
             FROM APPLICATIONS AS a
             INNER JOIN USERS AS u ON a.USER_ID = u.ID
             WHERE a.ID = ?
             FOR UPDATE`,
            [id]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Application not found' });
        }

        const application = rows[0];

        //Server also rejects a direct request when status is not Accepted
        if (application.STATUS !== 'Accepted') {
            await connection.rollback();
            return res.status(409).json({ message: 'Only accepted applicants can be converted' });
        }

        //Already an employee
        const [existing] = await connection.query('SELECT ID FROM EMPLOYEES WHERE USER_ID = ?', [application.USER_ID]);
        if (existing.length > 0 || application.ROLE !== 'client') {
            await connection.rollback();
            return res.status(409).json({ message: 'This user is already an employee' });
        }

        const [result] = await connection.query(
            `INSERT INTO EMPLOYEES
                (USER_ID, APPLICATION_ID, FULL_NAME, EMAIL, PHONE, POSITION, DEPARTMENT, SALARY, HIRE_DATE)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [application.USER_ID, application.ID, application.USERNAME, application.EMAIL,
                employee.phone, employee.position, employee.department, employee.salary, employee.hireDate]
        );

        await connection.query(`UPDATE USERS SET ROLE = 'employee' WHERE ID = ?`, [application.USER_ID]);

        await connection.commit();

        return res.status(201).json({
            message: `${application.USERNAME} is now an employee`,
            data: { employeeId: result.insertId }
        });
    } catch (error) {
        //Database error: nothing is saved
        await connection.rollback();
        return res.status(500).json({ message: 'Database error, nothing was saved' });
    } finally {
        connection.release();
    }
};

module.exports = {
    applyForJob,
    getMyApplications,
    getApplicantsForJob,
    updateApplicationStatus,
    downloadCv,
    convertToEmployee
};
