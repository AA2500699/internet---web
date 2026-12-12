const bcrypt = require('bcrypt');
const { db } = require('../db');
const {
    cleanText,
    normalizeEmail,
    validateEmail,
    validatePassword,
    validateLength
} = require('../utils/validators');

// Update account details of the logged in user (any role)
// Changing the email or the password needs the current password.
const updateMe = async (req, res) => {
    const { username, email, currentPassword, newPassword } = req.body || {};

    const cleanUsername = username === undefined ? undefined : cleanText(username);
    const cleanEmail = email === undefined ? undefined : normalizeEmail(email);

    if (cleanUsername === undefined && cleanEmail === undefined && !newPassword) {
        return res.status(400).json({ message: 'Please provide at least one field to update.' });
    }

    if (cleanUsername !== undefined) {
        const error = validateLength(cleanUsername, 'Name', 2, 100);
        if (error) return res.status(400).json({ message: error });
    }

    if (cleanEmail !== undefined) {
        const error = validateEmail(cleanEmail);
        if (error) return res.status(400).json({ message: error });
    }

    if (newPassword) {
        const error = validatePassword(newPassword);
        if (error) return res.status(400).json({ message: error });
    }

    try {
        const [users] = await db.query('SELECT * FROM USERS WHERE ID = ?', [req.user.id]);
        const user = users[0];

        const emailChanged = cleanEmail !== undefined && cleanEmail !== user.EMAIL;

        if (emailChanged || newPassword) {
            const ok = typeof currentPassword === 'string' &&
                await bcrypt.compare(currentPassword, user.PASSWORD);

            if (!ok) {
                return res.status(401).json({ message: 'Current password is incorrect' });
            }
        }

        const updatedUsername = cleanUsername || user.USERNAME;
        const updatedEmail = cleanEmail || user.EMAIL;
        const updatedPassword = newPassword ? await bcrypt.hash(newPassword, 12) : user.PASSWORD;

        // Parameterized query (no values are pasted into the SQL string)
        await db.query(
            'UPDATE USERS SET USERNAME = ?, EMAIL = ?, PASSWORD = ? WHERE ID = ?',
            [updatedUsername, updatedEmail, updatedPassword, req.user.id]
        );

        return res.status(200).json({
            message: 'Account updated successfully',
            user: { id: user.ID, username: updatedUsername, email: updatedEmail, role: user.ROLE }
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'An account with this email already exists' });
        }
        return res.status(500).json({ message: 'Database error' });
    }
};

module.exports = {
    updateMe
};
