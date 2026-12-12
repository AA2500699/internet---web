const express = require('express');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();

const authRouter = require('./routes/authRoutes');
const userRouter = require('./routes/userRoutes');
const jobRouter = require('./routes/jobRoutes');
const applicationRouter = require('./routes/applicationRoutes');
const employeeRouter = require('./routes/employeeRoutes');
const requestRouter = require('./routes/requestRoutes');
const dashboardRouter = require('./routes/dashboardRoutes');

// Create an instance of the Express application
const app = express();

// Secure HTTP headers. CVs are downloaded from another port, so allow cross-origin resources.
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Both 127.0.0.1 and localhost are allowed, so the cookie works either way
const allowedOrigins = (process.env.FRONTEND_ORIGINS || 'http://127.0.0.1:5500,http://localhost:5500')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

// General rate limit for the whole API (the strict login limit is in authRoutes)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 500,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please try again later.' }
});

// Use middleware to parse JSON data from request bodies
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(generalLimiter);

app.get('/', (req, res) => {
  res.json({ message: 'TalentBridge API is running' });
});

app.use('/auth', authRouter);
app.use('/users', userRouter);
app.use('/jobs', jobRouter);
app.use('/applications', applicationRouter);
app.use('/employees', employeeRouter);
app.use('/requests', requestRouter);
app.use('/dashboard', dashboardRouter);

// Unknown route
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Central error handler (bad JSON, unexpected errors)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large' });
  }
  console.error(err);
  return res.status(500).json({ message: 'Server error' });
});

module.exports = {
  app,
};
