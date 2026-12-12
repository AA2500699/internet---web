const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
    registerUser,
    loginUser,
    logoutUser,
    getMe,
    forgotPassword,
    resetPassword
} = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddlewares');

const authRouter = express.Router();

// Login throttling: 10 FAILED attempts per 15 minutes per IP
// (successful logins do not count, so normal users are never blocked)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts from this IP, please try again in 15 minutes.' }
});

authRouter.post('/register', authLimiter, registerUser);   // Sign up (client)
authRouter.post('/login', authLimiter, loginUser);         // Login
authRouter.post('/logout', logoutUser);                    // Logout
authRouter.get('/me', verifyToken, getMe);                 // Current user

authRouter.post('/forgot-password', authLimiter, forgotPassword);
authRouter.post('/reset-password', authLimiter, resetPassword);

module.exports = authRouter;
