import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';

// Vercel's filesystem is read-only except /tmp; locally use ./uploads (created if missing)
const UPLOAD_DIR = process.env.VERCEL ? os.tmpdir() : path.resolve('uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
    destination(req, file, cb) {
        cb(null, UPLOAD_DIR);
    },
    filename(req, file, cb) {
        cb(null, `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`);
    },
});

// Accept JPG/PNG only. A rejected file is skipped (not thrown) so the request body is
// still read to the end; the controller then answers with a clean 400.
const fileFilter = (req, file, cb) => {
    const okExt = /\.(jpe?g|png)$/i.test(file.originalname);
    const okType = /^image\/(jpe?g|png)$/i.test(file.mimetype);
    if (okExt && okType) return cb(null, true);
    req.fileValidationError = 'Images only (JPG or PNG)';
    return cb(null, false);
};

export const upload = multer({
    storage,
    limits: {
        fileSize: process.env.MAX_FILE_SIZE ? parseInt(process.env.MAX_FILE_SIZE, 10) : 10 * 1024 * 1024,
    },
    fileFilter,
});
