const express = require('express');
const {
    listEmployees,
    createEmployee,
    updateEmployee,
    deleteEmployee,
    getMyRecord
} = require('../controllers/employeeController');
const { verifyToken, requireRole } = require('../middlewares/authMiddlewares');

const employeeRouter = express.Router();

employeeRouter.use(verifyToken);

// Employee: own record ("/me" must come before "/:id")
employeeRouter.get('/me', requireRole('employee'), getMyRecord);

// Recruiter
employeeRouter.get('/', requireRole('recruiter'), listEmployees);
employeeRouter.post('/', requireRole('recruiter'), createEmployee);
employeeRouter.put('/:id', requireRole('recruiter'), updateEmployee);
employeeRouter.delete('/:id', requireRole('recruiter'), deleteEmployee);

module.exports = employeeRouter;
