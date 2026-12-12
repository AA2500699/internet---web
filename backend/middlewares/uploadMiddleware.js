const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const CV_DIR = path.join(__dirname, '..', 'uploads', 'cvs');
const MAX_CV_SIZE = 2 * 1024 * 1024; // 2 MB

fs.mkdirSync(CV_DIR, { recursive: true });

// Save every CV under a new random name, never the name the user sent
const storage = multer.diskStorage({
    destination: CV_DIR,
    filename: (req, file, cb) => {
        cb(null, `${crypto.randomBytes(16).toString('hex')}.pdf`);
    }
});

// First check: browser reported type and extension
const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();

    if (file.mimetype === 'application/pdf' && ext === '.pdf') {
        return cb(null, true);
    }

    const error = new Error('Only PDF files are allowed');
    error.isUploadError = true;
    cb(error);
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_CV_SIZE,
        files: 1,
        fields: 5
    }
});

// Wraps multer so its errors come back as clean 400 JSON messages
const uploadCv = (req, res, next) => {
    upload.single('cv')(req, res, (err) => {
        if (!err) return next();

        if (err instanceof multer.MulterError) {
            const message = err.code === 'LIMIT_FILE_SIZE'
                ? 'CV must be 2 MB or smaller'
                : 'Invalid upload';
            return res.status(400).json({ message });
        }

        if (err.isUploadError) {
            return res.status(400).json({ message: err.message });
        }

        return next(err);
    });
};

// Second check: the file content really starts like a PDF ("%PDF-")
const isRealPdf = async (filePath) => {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const buffer = Buffer.alloc(5);
        await handle.read(buffer, 0, 5, 0);
        return buffer.toString('latin1') === '%PDF-';
    } finally {
        await handle.close();
    }
};

const removeFile = async (filePath) => {
    if (!filePath) return;
    await fs.promises.unlink(filePath).catch(() => {});
};

// Builds a safe path from the stored name (basename blocks "../" tricks)
const cvPath = (fileName) => path.join(CV_DIR, path.basename(fileName));

module.exports = {
    uploadCv,
    isRealPdf,
    removeFile,
    cvPath
};
