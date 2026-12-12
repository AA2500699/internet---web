const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    dateStrings: true // return DATE / DATETIME as plain strings
}); // configs

// Users: one account that moves from client -> employee
const createUserTable = `CREATE TABLE IF NOT EXISTS USERS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USERNAME VARCHAR(100) NOT NULL,
        EMAIL VARCHAR(255) UNIQUE NOT NULL,
        PASSWORD VARCHAR(255) NOT NULL,
        ROLE ENUM('client', 'employee', 'recruiter') NOT NULL DEFAULT 'client',
        CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

// One-time password reset tokens (only the SHA-256 hash is stored)
const createPasswordResetTable = `CREATE TABLE IF NOT EXISTS PASSWORD_RESETS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USER_ID INT NOT NULL,
        TOKEN_HASH CHAR(64) NOT NULL UNIQUE,
        EXPIRES_AT DATETIME NOT NULL,
        USED TINYINT(1) NOT NULL DEFAULT 0,
        CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (USER_ID) REFERENCES USERS(ID) ON DELETE CASCADE
)`;

const createJobTable = `CREATE TABLE IF NOT EXISTS JOBS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        TITLE VARCHAR(150) NOT NULL,
        DEPARTMENT VARCHAR(100) NOT NULL,
        LOCATION VARCHAR(100) NOT NULL,
        TYPE ENUM('Full-time', 'Part-time', 'Internship', 'Contract') NOT NULL DEFAULT 'Full-time',
        DESCRIPTION TEXT NOT NULL,
        REQUIREMENTS TEXT NULL,
        SALARY_RANGE VARCHAR(100) NULL,
        STATUS ENUM('open', 'closed') NOT NULL DEFAULT 'open',
        CREATED_BY INT NULL,
        CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (CREATED_BY) REFERENCES USERS(ID) ON DELETE SET NULL
)`;

// UNIQUE (USER_ID, JOB_ID) = one application per job
const createApplicationTable = `CREATE TABLE IF NOT EXISTS APPLICATIONS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USER_ID INT NOT NULL,
        JOB_ID INT NOT NULL,
        COVER_LETTER TEXT NOT NULL,
        CV_FILE VARCHAR(100) NOT NULL,
        STATUS ENUM('Submitted', 'Under Review', 'Interview', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Submitted',
        CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UPDATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (USER_ID) REFERENCES USERS(ID) ON DELETE CASCADE,
        FOREIGN KEY (JOB_ID) REFERENCES JOBS(ID) ON DELETE CASCADE,
        UNIQUE (USER_ID, JOB_ID)
)`;

// USER_ID is NULL when HR adds a record for someone without an account
const createEmployeeTable = `CREATE TABLE IF NOT EXISTS EMPLOYEES (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USER_ID INT NULL UNIQUE,
        APPLICATION_ID INT NULL,
        FULL_NAME VARCHAR(100) NOT NULL,
        EMAIL VARCHAR(255) NOT NULL,
        PHONE VARCHAR(20) NULL,
        POSITION VARCHAR(100) NOT NULL,
        DEPARTMENT VARCHAR(100) NOT NULL,
        SALARY DECIMAL(10,2) NOT NULL CHECK (SALARY >= 0),
        HIRE_DATE DATE NOT NULL,
        CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (USER_ID) REFERENCES USERS(ID) ON DELETE SET NULL,
        FOREIGN KEY (APPLICATION_ID) REFERENCES APPLICATIONS(ID) ON DELETE SET NULL
)`;

const createRequestTable = `CREATE TABLE IF NOT EXISTS REQUESTS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        EMPLOYEE_ID INT NOT NULL,
        TYPE ENUM('Leave', 'Equipment', 'Salary Certificate') NOT NULL,
        DETAILS TEXT NOT NULL,
        START_DATE DATE NULL,
        END_DATE DATE NULL,
        STATUS ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
        RECRUITER_COMMENT VARCHAR(500) NULL,
        REVIEWED_BY INT NULL,
        REVIEWED_AT DATETIME NULL,
        CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (EMPLOYEE_ID) REFERENCES EMPLOYEES(ID) ON DELETE CASCADE,
        FOREIGN KEY (REVIEWED_BY) REFERENCES USERS(ID) ON DELETE SET NULL
)`;

// Order matters because of the foreign keys
const createTables = [
    { name: 'Users', sql: createUserTable },
    { name: 'Password resets', sql: createPasswordResetTable },
    { name: 'Jobs', sql: createJobTable },
    { name: 'Applications', sql: createApplicationTable },
    { name: 'Employees', sql: createEmployeeTable },
    { name: 'Requests', sql: createRequestTable }
];

const initDatabase = async () => {
    for (const table of createTables) {
        await db.query(table.sql);
        console.log(`${table.name} table created or already exists.`);
    }
};

module.exports = {
    db,
    initDatabase
};
