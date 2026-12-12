const express = require('express');
const {
    createRequest,
    getMyRequests,
    listRequests,
    reviewRequest
} = require('../controllers/requestController');
const { verifyToken, requireRole } = require('../middlewares/authMiddlewares');

const requestRouter = express.Router();

requestRouter.use(verifyToken);

// Employee
requestRouter.post('/', requireRole('employee'), createRequest);
requestRouter.get('/mine', requireRole('employee'), getMyRequests);

// Recruiter
requestRouter.get('/', requireRole('recruiter'), listRequests);          // ?status=Pending
requestRouter.patch('/:id', requireRole('recruiter'), reviewRequest);    // Approve / reject

module.exports = requestRouter;
