const logger = require('../utils/logger');

class ErrorHandlerMiddleware {
  handler() {
    return (err, req, res, next) => {
      logger.error('Unhandled error', {
        error: err.message,
        stack: err.stack,
        path: req.path,
        method: req.method
      });

      const statusCode = err.statusCode || 500;
      const message = err.message || 'Internal server error';

      res.status(statusCode).json({
        success: false,
        message: process.env.NODE_ENV === 'production' 
          ? 'An error occurred' 
          : message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
      });
    };
  }

  notFound() {
    return (req, res) => {
      res.status(404).json({
        success: false,
        message: 'Route not found',
        path: req.path
      });
    };
  }
}

module.exports = new ErrorHandlerMiddleware();

