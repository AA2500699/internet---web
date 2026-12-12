const dotenv = require('dotenv');
dotenv.config();

const { app } = require('./index.js');
const { db, initDatabase } = require('./db.js');

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
    process.exitCode = 1;
    return;
  }

  try {
    await initDatabase();

    const port = process.env.PORT || 5000;
    const host = process.env.HOSTNAME || 'localhost';

    app.listen(port, host, () => {
      console.log(`Server is running at http://${host}:${port}`);
    });
  } catch (error) {
    console.error('Error initializing the database:', error);
    process.exitCode = 1;
    await db.end();
  }
}

startServer();
