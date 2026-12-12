const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { db } = require('../db');
const {
    cleanText,
    normalizeEmail,
    validateRequired,
    validateEmail,
    validatePassword,
    validateLength
} = require('../utils/validators');
const signToken = require('../utils/signToken');
const { setAuthCookie, clearAuthCookie } = require('../utils/cookies');

const RESET_TOKEN_MINUTES = 30;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const publicUser = (user) => ({
    id: user.ID,
    username: user.USERNAME,
    email: user.EMAIL,
    role: user.ROLE
});

// Sign up: every new account starts as a client (job seeker)
const registerUser = async (req, res) => {
    const { username, email, password } = req.body || {};

    // Clean input (do NOT trim or lowercase passwords)
    const cleanUsername = cleanText(username);
    const cleanEmail = normalizeEmail(email);

    // Check required fields
    const requiredError = validateRequired(
        { username: cleanUsername, email: cleanEmail, password },
        ['username', 'email', 'password']
    );
    if (requiredError) {
        return res.status(400).json({ message: requiredError });
    }

    // Validate each field
    const error =
        validateLength(cleanUsername, 'Name', 2, 100) ||
        validateEmail(cleanEmail) ||
        validatePassword(password);

    if (error) {
        return res.status(400).json({ message: error });
    }

    try {
        // Hash password using bcrypt
        const hashedPassword = await bcrypt.hash(password, 12);

        // Parameterized query
        const [result] = await db.query(
            `INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE) VALUES (?, ?, ?, 'client')`,
            [cleanUsername, cleanEmail, hashedPassword]
        );

        // Log the user in straight away
        setAuthCookie(res, signToken(result.insertId, 'client'));

        return res.status(201).json({
            message: 'Account created successfully',
            user: { id: result.insertId, username: cleanUsername, email: cleanEmail, role: 'client' }
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'An account with this email already exists' });
        }
        return res.status(500).json({ message: 'Registration error' });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);

    if (!cleanEmail || typeof password !== 'string' || !password) {
        return res.status(400).json({ message: 'Please provide both email and password.' });
    }

    try {
        const [users] = await db.query(
            'SELECT ID, USERNAME, EMAIL, PASSWORD, ROLE FROM USERS WHERE EMAIL = ?',
            [cleanEmail]
        );

        // Same message for "no such user" and "wrong password"
        if (users.length === 0) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.PASSWORD);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        setAuthCookie(res, signToken(user.ID, user.ROLE));

        return res.status(200).json({
            message: 'Logged in successfully',
            user: publicUser(user)
        });
    } catch (error) {
        return res.status(500).json({ message: 'Login error' });
    }
};

const logoutUser = (req, res) => {
    clearAuthCookie(res);
    return res.status(200).json({ message: 'Logged out successfully' });
};

// Who is logged in? (verifyToken already loaded the user)
const getMe = (req, res) => {
    return res.status(200).json({ user: req.user });
};

// Forgot password: create a one time token that expires after 30 minutes
const forgotPassword = async (req, res) => {
    const cleanEmail = normalizeEmail((req.body || {}).email);

    const emailError = validateEmail(cleanEmail);
    if (emailError) {
        return res.status(400).json({ message: emailError });
    }

    // Same answer whether the account exists or not
    const genericMessage = 'If an account with that email exists, a reset link has been created. It expires in 30 minutes.';

    try {
        const [users] = await db.query('SELECT ID FROM USERS WHERE EMAIL = ?', [cleanEmail]);

        if (users.length === 0) {
            return res.status(200).json({ message: genericMessage });
        }

        const userId = users[0].ID;
        const token = crypto.randomBytes(32).toString('hex');

        // Old unused links stop working when a new one is requested
        await db.query('UPDATE PASSWORD_RESETS SET USED = 1 WHERE USER_ID = ? AND USED = 0', [userId]);

        // Only the hash is stored, so a database leak does not reveal valid links
        await db.query(
            `INSERT INTO PASSWORD_RESETS (USER_ID, TOKEN_HASH, EXPIRES_AT)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
            [userId, hashToken(token), RESET_TOKEN_MINUTES]
        );

        const body = { message: genericMessage };

        // There is no email service in this project. In development the token is
        // returned (and logged) so the reset page can be tested. In production it
        // would be emailed instead and never sent back in the response.
        if (process.env.NODE_ENV !== 'production') {
            console.log(`[DEV] Password reset token for ${cleanEmail}: ${token}`);
            body.devResetToken = token;
        }

        return res.status(200).json(body);
    } catch (error) {
        return res.status(500).json({ message: 'Could not create reset link' });
    }
};

const resetPassword = async (req, res) => {
    const { token, password } = req.body || {};

    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
        return res.status(400).json({ message: 'Invalid or expired reset link' });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
        return res.status(400).json({ message: passwordError });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT ID, USER_ID FROM PASSWORD_RESETS
             WHERE TOKEN_HASH = ? AND USED = 0 AND EXPIRES_AT > NOW()
             FOR UPDATE`,
            [hashToken(token)]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(400).json({ message: 'Invalid or expired reset link' });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        await connection.query('UPDATE USERS SET PASSWORD = ? WHERE ID = ?', [hashedPassword, rows[0].USER_ID]);
        await connection.query('UPDATE PASSWORD_RESETS SET USED = 1 WHERE USER_ID = ?', [rows[0].USER_ID]);

        await connection.commit();

        clearAuthCookie(res);
        return res.status(200).json({ message: 'Password updated. You can now log in.' });
    } catch (error) {
        await connection.rollback();
        return res.status(500).json({ message: 'Could not reset password' });
    } finally {
        connection.release();
    }
};

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getMe,
    forgotPassword,
    resetPassword
};
