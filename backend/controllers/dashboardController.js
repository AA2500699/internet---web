const { db } = require('../db');

// RECRUITER: numbers and short lists for the dashboard
const getDashboard = async (req, res) => {
    try {
        const [[counts]] = await db.query(
            `SELECT
                (SELECT COUNT(*) FROM JOBS WHERE STATUS = 'open') AS OPEN_JOBS,
                (SELECT COUNT(*) FROM APPLICATIONS WHERE STATUS = 'Submitted') AS NEW_APPLICANTS,
                (SELECT COUNT(*) FROM REQUESTS WHERE STATUS = 'Pending') AS PENDING_REQUESTS,
                (SELECT COUNT(*) FROM EMPLOYEES) AS EMPLOYEES`
        );

        const [recentApplicants] = await db.query(
            `SELECT a.ID, a.STATUS, a.CREATED_AT, a.JOB_ID, u.USERNAME, j.TITLE
             FROM APPLICATIONS AS a
             INNER JOIN USERS AS u ON a.USER_ID = u.ID
             INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
             WHERE a.STATUS = 'Submitted'
             ORDER BY a.CREATED_AT DESC, a.ID DESC
             LIMIT 5`
        );

        const [pendingRequests] = await db.query(
            `SELECT r.ID, r.TYPE, r.CREATED_AT, e.FULL_NAME
             FROM REQUESTS AS r
             INNER JOIN EMPLOYEES AS e ON r.EMPLOYEE_ID = e.ID
             WHERE r.STATUS = 'Pending'
             ORDER BY r.CREATED_AT DESC, r.ID DESC
             LIMIT 5`
        );

        return res.status(200).json({
            data: {
                openJobs: Number(counts.OPEN_JOBS),
                newApplicants: Number(counts.NEW_APPLICANTS),
                pendingRequests: Number(counts.PENDING_REQUESTS),
                employees: Number(counts.EMPLOYEES),
                recentApplicants,
                latestPendingRequests: pendingRequests
            }
        });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

module.exports = { getDashboard };
