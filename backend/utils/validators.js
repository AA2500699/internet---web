// Trim text but keep its case (names, titles, descriptions)
const cleanText = (value) => {
    if (typeof value !== 'string') return '';
    return value.trim();
};

// Emails are compared case-insensitively, so store them lowercase
const normalizeEmail = (value) => {
    if (typeof value !== 'string') return '';
    return value.trim().toLowerCase();
};

const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return typeof email === 'string' && emailRegex.test(email);
};

const isStrongPassword = (password) => {
    if (typeof password !== 'string') return false;

    const passRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
    return passRegex.test(password);
};

const validateRequired = (fields, requiredKeys) => {
    for (const key of requiredKeys) {
        if (typeof fields[key] !== 'string' ||
            !fields[key].trim()) {
            return `${key} is required`;
        }
    }
    return null;
};

const validateEmail = (email) => {
    if (!email) return 'Email is required';
    if (!isValidEmail(email)) return 'Invalid email format';
    if (email.length > 255) return 'Email is too long';
    return null;
};

const validatePassword = (password) => {
    if (!password) return 'Password is required';
    if (typeof password === 'string' && password.length > 72) {
        return 'Password must be at most 72 characters';
    }
    if (!isStrongPassword(password)) {
        return 'Password must have 8+ chars, upper, lower, number, and special char';
    }
    return null;
};

const validateLength = (value, label, min, max) => {
    if (value.length < min) return `${label} must be at least ${min} characters`;
    if (value.length > max) return `${label} must be at most ${max} characters`;
    return null;
};

// IDs from the URL must be positive whole numbers
const toId = (value) => {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
};

// YYYY-MM-DD that is a real calendar date
const isValidDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const isValidPhone = (value) => /^\+?[0-9][0-9\s-]{6,18}$/.test(value);

module.exports = {
    cleanText,
    normalizeEmail,
    isValidEmail,
    isStrongPassword,
    validateRequired,
    validateEmail,
    validatePassword,
    validateLength,
    toId,
    isValidDate,
    isValidPhone
};
