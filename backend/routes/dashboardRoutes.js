const express = require('express');
const { getDashboard } = require('../controllers/dashboardController');
const { verifyToken, requireRole } = require('../middlewares/authMiddlewares');

const dashboardRouter = express.Router();

dashboardRouter.get('/', verifyToken, requireRole('recruiter'), getDashboard);

module.exports = dashboardRouter;
