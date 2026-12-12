const express = require('express');
const {
    getMyApplications,
    updateApplicationStatus,
    downloadCv,
    convertToEmployee
} = require('../controllers/applicationController');
const { verifyToken, requireRole } = require('../middlewares/authMiddlewares');

const applicationRouter = express.Router();

// Every route here needs a logged-in user
applicationRouter.use(verifyToken);

// Client (an employee can still see the applications from before they were hired)
applicationRouter.get('/mine', requireRole('client', 'employee'), getMyApplications);

// Recruiter, or the owner of the CV (checked inside the controller)
applicationRouter.get('/:id/cv', downloadCv);

// Recruiter
applicationRouter.patch('/:id/status', requireRole('recruiter'), updateApplicationStatus);
applicationRouter.post('/:id/convert', requireRole('recruiter'), convertToEmployee);

module.exports = applicationRouter;
