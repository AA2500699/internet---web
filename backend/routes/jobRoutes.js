const express = require('express');
const {
    listOpenJobs,
    getJobById,
    listAllJobs,
    createJob,
    updateJob,
    setJobStatus,
    deleteJob
} = require('../controllers/jobController');
const {
    applyForJob,
    getApplicantsForJob
} = require('../controllers/applicationController');
const { verifyToken, requireRole } = require('../middlewares/authMiddlewares');
const { uploadCv } = require('../middlewares/uploadMiddleware');

const jobRouter = express.Router();
const recruiterOnly = [verifyToken, requireRole('recruiter')];

// Fixed paths go BEFORE "/:id", otherwise "/manage" would be read as an id
jobRouter.get('/manage', recruiterOnly, listAllJobs);           // All jobs + applicant counts

// Public
jobRouter.get('/', listOpenJobs);                               // Open jobs 
jobRouter.get('/:id', getJobById);                              // Job details

// Client
jobRouter.post('/:id/apply', verifyToken, requireRole('client'), uploadCv, applyForJob);

// Recruiter
jobRouter.post('/', recruiterOnly, createJob);                  // Post a job
jobRouter.put('/:id', recruiterOnly, updateJob);                // Edit a job
jobRouter.patch('/:id/status', recruiterOnly, setJobStatus);    // Open / close
jobRouter.delete('/:id', recruiterOnly, deleteJob);             // Delete
jobRouter.get('/:id/applicants', recruiterOnly, getApplicantsForJob);

module.exports = jobRouter;
