const { db } = require('../db');
const { cleanText, validateLength, toId } = require('../utils/validators');
const { JOB_TYPES, JOB_STATUSES } = require('../utils/constants');
const { removeFile, cvPath } = require('../middlewares/uploadMiddleware');

// Validates the job form and returns either { error } or { job }
const validateJobInput = (body) => {
    const job = {
        title: cleanText(body.title),
        department: cleanText(body.department),
        location: cleanText(body.location),
        type: cleanText(body.type) || 'Full-time',
        description: cleanText(body.description),
        requirements: cleanText(body.requirements),
        salaryRange: cleanText(body.salaryRange)
    };

    const error =
        validateLength(job.title, 'Title', 2, 150) ||
        validateLength(job.department, 'Department', 2, 100) ||
        validateLength(job.location, 'Location', 2, 100) ||
        validateLength(job.description, 'Description', 10, 5000) ||
        validateLength(job.requirements, 'Requirements', 0, 5000) ||
        validateLength(job.salaryRange, 'Salary range', 0, 100) ||
        (!JOB_TYPES.includes(job.type) ? `Type must be one of: ${JOB_TYPES.join(', ')}` : null);

    return error ? { error } : { job };
};

// Escape % and _ so a search for "100%" is not treated as a wildcard
const likePattern = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

// PUBLIC: open jobs, with optional search and type filter
const listOpenJobs = async (req, res) => {
    const search = cleanText(req.query.search).slice(0, 100);
    const type = cleanText(req.query.type);

    let query = `SELECT ID, TITLE, DEPARTMENT, LOCATION, TYPE, SALARY_RANGE, CREATED_AT
                 FROM JOBS WHERE STATUS = 'open'`;
    const params = [];

    if (search) {
        query += ' AND (TITLE LIKE ? OR DEPARTMENT LIKE ? OR LOCATION LIKE ?)';
        const pattern = likePattern(search);
        params.push(pattern, pattern, pattern);
    }

    if (type && JOB_TYPES.includes(type)) {
        query += ' AND TYPE = ?';
        params.push(type);
    }

    query += ' ORDER BY CREATED_AT DESC, ID DESC';

    try {
        const [jobs] = await db.query(query, params);
        return res.status(200).json({
            status: 'success',
            results: jobs.length,
            data: jobs
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// PUBLIC: one job (closed jobs are still shown, but marked closed)
const getJobById = async (req, res) => {
    const id = toId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Invalid job ID' });
    }

    try {
        const [jobs] = await db.query(
            `SELECT ID, TITLE, DEPARTMENT, LOCATION, TYPE, DESCRIPTION, REQUIREMENTS,
                    SALARY_RANGE, STATUS, CREATED_AT
             FROM JOBS WHERE ID = ?`,
            [id]
        );

        if (jobs.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }

        return res.status(200).json({ data: jobs[0] });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// RECRUITER: all jobs (open and closed) with applicant counts
const listAllJobs = async (req, res) => {
    try {
        const [jobs] = await db.query(
            `SELECT j.*,
                    COUNT(a.ID) AS APPLICANT_COUNT,
                    SUM(a.STATUS = 'Submitted') AS NEW_APPLICANTS
             FROM JOBS AS j
             LEFT JOIN APPLICATIONS AS a ON a.JOB_ID = j.ID
             GROUP BY j.ID
             ORDER BY j.CREATED_AT DESC, j.ID DESC`
        );

        return res.status(200).json({
            status: 'success',
            results: jobs.length,
            data: jobs.map((job) => ({ ...job, NEW_APPLICANTS: Number(job.NEW_APPLICANTS) || 0 }))
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

const createJob = async (req, res) => {
    const { error, job } = validateJobInput(req.body || {});
    if (error) {
        return res.status(400).json({ message: error });
    }

    try {
        const [result] = await db.query(
            `INSERT INTO JOBS (TITLE, DEPARTMENT, LOCATION, TYPE, DESCRIPTION, REQUIREMENTS, SALARY_RANGE, CREATED_BY)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [job.title, job.department, job.location, job.type, job.description,
                job.requirements || null, job.salaryRange || null, req.user.id]
        );

        return res.status(201).json({
            message: 'Job posted successfully',
            data: { id: result.insertId }
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

const updateJob = async (req, res) => {
    const id = toId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Invalid job ID' });
    }

    const { error, job } = validateJobInput(req.body || {});
    if (error) {
        return res.status(400).json({ message: error });
    }

    try {
        const [result] = await db.query(
            `UPDATE JOBS SET TITLE = ?, DEPARTMENT = ?, LOCATION = ?, TYPE = ?,
                    DESCRIPTION = ?, REQUIREMENTS = ?, SALARY_RANGE = ?
             WHERE ID = ?`,
            [job.title, job.department, job.location, job.type, job.description,
                job.requirements || null, job.salaryRange || null, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }

        return res.status(200).json({ message: 'Job updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// Open or close a job
const setJobStatus = async (req, res) => {
    const id = toId(req.params.id);
    const status = cleanText((req.body || {}).status);

    if (!id) {
        return res.status(400).json({ message: 'Invalid job ID' });
    }
    if (!JOB_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Status must be open or closed' });
    }

    try {
        const [result] = await db.query('UPDATE JOBS SET STATUS = ? WHERE ID = ?', [status, id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }

        return res.status(200).json({ message: `Job ${status === 'open' ? 'reopened' : 'closed'}` });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

// Delete a job, its applications (FK cascade) and their CV files
const deleteJob = async (req, res) => {
    const id = toId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Invalid job ID' });
    }

    try {
        const [files] = await db.query('SELECT CV_FILE FROM APPLICATIONS WHERE JOB_ID = ?', [id]);
        const [result] = await db.query('DELETE FROM JOBS WHERE ID = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }

        await Promise.all(files.map((row) => removeFile(cvPath(row.CV_FILE))));

        return res.status(200).json({ message: 'Job deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

module.exports = {
    listOpenJobs,
    getJobById,
    listAllJobs,
    createJob,
    updateJob,
    setJobStatus,
    deleteJob
};
