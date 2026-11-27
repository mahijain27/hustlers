import logger from '../utils/logger.js';

export const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;

    // Multer upload limits (e.g. file too large) are client errors
    if (err.name === 'MulterError') {
        statusCode = 400;
        err.message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 10 MB)' : err.message;
    }
    let message = err.message;

    // Handle Mongoose cast error (bad object ID)
    if (err.name === 'CastError' && err.kind === 'ObjectId') {
        statusCode = 404;
        message = 'Resource not found';
    }

    // Handle duplicate key error
    if (err.code === 11000) {
        statusCode = 400;
        message = 'Duplicate field value entered';
    }

    // Log error
    logger.error(err.message, err);

    res.status(statusCode).json({
        success: false,
        message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
};

export const notFound = (req, res, next) => {
    const error = new Error(`Not Found - ${req.originalUrl}`);
    res.status(404);
    next(error);
};
