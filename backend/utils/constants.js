// Allowed values (must match the ENUMs in db.js)
const ROLES = ['client', 'employee', 'recruiter'];

const JOB_TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract'];
const JOB_STATUSES = ['open', 'closed'];

const APPLICATION_STATUSES = ['Submitted', 'Under Review', 'Interview', 'Accepted', 'Rejected'];

const REQUEST_TYPES = ['Leave', 'Equipment', 'Salary Certificate'];
const REQUEST_STATUSES = ['Pending', 'Approved', 'Rejected'];

module.exports = {
    ROLES,
    JOB_TYPES,
    JOB_STATUSES,
    APPLICATION_STATUSES,
    REQUEST_TYPES,
    REQUEST_STATUSES
};
