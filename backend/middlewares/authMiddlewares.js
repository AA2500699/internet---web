const jwt = require('jsonwebtoken');
const { db } = require('../db');

// Checks the JWT cookie, then loads the user from the database.
// Reading the role from the database (not only from the token) means a
// client who was just converted to an employee gets the new role right away,
// and a deleted user cannot keep using an old token.
const verifyToken = async (req, res, next) => {
    const token = req.cookies.jwt;

    if (!token) {
        return res.status(401).json({
            message: "Authentication required: No token provided"
        });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

    try {
        const [users] = await db.query(
            'SELECT ID, USERNAME, EMAIL, ROLE FROM USERS WHERE ID = ?',
            [decoded.id]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "Account no longer exists"
            });
        }

        req.user = {
            id: users[0].ID,
            username: users[0].USERNAME,
            email: users[0].EMAIL,
            role: users[0].ROLE
        };

        next();
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Use after verifyToken: requireRole('recruiter') or requireRole('client', 'employee')
const requireRole = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                message: `Access denied: ${roles.join(' or ')} only`
            });
        }

        next();
    };
};

module.exports = {
    verifyToken,
    requireRole
};
