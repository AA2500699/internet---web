// Same cookie settings everywhere, so login and logout always match
const authCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    sameSite: 'lax'
};

const setAuthCookie = (res, token) => {
    res.cookie('jwt', token, {
        ...authCookieOptions,
        maxAge: 60 * 60 * 1000 // 1 hour, same as JWT_EXPIRES_IN
    });
};

const clearAuthCookie = (res) => {
    res.clearCookie('jwt', authCookieOptions);
};

module.exports = {
    setAuthCookie,
    clearAuthCookie
};
