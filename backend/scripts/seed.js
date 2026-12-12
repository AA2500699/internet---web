// Creates the first recruiter (HR) account and a few sample jobs.
// Sign up only creates clients, so this is how the recruiter account is made.
// Run with:  npm run seed
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');
dotenv.config();

const { db, initDatabase } = require('../db');
const { validatePassword, normalizeEmail } = require('../utils/validators');

const sampleJobs = [
    {
        title: 'Junior Web Developer',
        department: 'Engineering',
        location: 'Cairo, Egypt',
        type: 'Full-time',
        salaryRange: 'EGP 15,000 - 22,000 / month',
        description: 'Build and maintain our internal tools and public website using HTML, CSS, JavaScript and Node.js. You will work closely with senior developers and take part in code reviews.',
        requirements: '- Basic knowledge of HTML, CSS and JavaScript\n- Familiar with Git\n- Some experience with Node.js or any backend framework is a plus'
    },
    {
        title: 'HR Assistant',
        department: 'Human Resources',
        location: 'Cairo, Egypt',
        type: 'Full-time',
        salaryRange: 'EGP 12,000 - 16,000 / month',
        description: 'Support the HR team with recruitment, onboarding new employees and keeping employee records up to date.',
        requirements: '- Strong communication skills\n- Organised and detail oriented\n- Good English'
    },
    {
        title: 'Cybersecurity Intern',
        department: 'IT Security',
        location: 'Remote',
        type: 'Internship',
        salaryRange: 'Paid internship',
        description: 'A 3-month internship helping the security team review access controls, run vulnerability scans and document findings.',
        requirements: '- Student in computing, cybersecurity or a related field\n- Basic networking knowledge\n- Curious and eager to learn'
    },
    {
        title: 'Customer Support Agent',
        department: 'Customer Success',
        location: 'Alexandria, Egypt',
        type: 'Part-time',
        salaryRange: null,
        description: 'Answer customer questions by phone, email and chat, and pass technical issues to the right team.',
        requirements: '- Patient and friendly\n- Arabic and English'
    }
];

async function seed() {
    try {
        await initDatabase();

        const name = process.env.SEED_RECRUITER_NAME || 'HR Recruiter';
        const email = normalizeEmail(process.env.SEED_RECRUITER_EMAIL || 'recruiter@talentbridge.com');
        const password = process.env.SEED_RECRUITER_PASSWORD || 'Recruiter@123';

        const passwordError = validatePassword(password);
        if (passwordError) {
            throw new Error(`SEED_RECRUITER_PASSWORD: ${passwordError}`);
        }

        const [existing] = await db.query('SELECT ID FROM USERS WHERE EMAIL = ?', [email]);
        let recruiterId;

        if (existing.length > 0) {
            recruiterId = existing[0].ID;
            await db.query(`UPDATE USERS SET ROLE = 'recruiter' WHERE ID = ?`, [recruiterId]);
            console.log(`Recruiter already exists: ${email}`);
        } else {
            const hashed = await bcrypt.hash(password, 12);
            const [result] = await db.query(
                `INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE) VALUES (?, ?, ?, 'recruiter')`,
                [name, email, hashed]
            );
            recruiterId = result.insertId;
            console.log(`Recruiter created: ${email} / ${password}`);
        }

        const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM JOBS');
        if (total === 0) {
            for (const job of sampleJobs) {
                await db.query(
                    `INSERT INTO JOBS (TITLE, DEPARTMENT, LOCATION, TYPE, DESCRIPTION, REQUIREMENTS, SALARY_RANGE, CREATED_BY)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [job.title, job.department, job.location, job.type, job.description,
                        job.requirements, job.salaryRange, recruiterId]
                );
            }
            console.log(`${sampleJobs.length} sample jobs added.`);
        } else {
            console.log('Jobs table is not empty, sample jobs skipped.');
        }
    } catch (error) {
        console.error('Seed failed:', error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
}

seed();
