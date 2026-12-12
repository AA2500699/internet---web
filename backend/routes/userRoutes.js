const express = require('express');
const { updateMe } = require('../controllers/userController');
const { verifyToken } = require('../middlewares/authMiddlewares');

const userRouter = express.Router();

// Any logged-in user can update their own account details
userRouter.put('/me', verifyToken, updateMe);

module.exports = userRouter;
