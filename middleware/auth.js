const authService = require('../services/authService');
const logger = require('../utils/logger');

class AuthMiddleware {
  async authenticateToken(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          message: 'No token provided'
        });
      }

      const token = authHeader.split(' ')[1];
      
      // Verify token
      const decoded = await authService.verifyToken(token);
      
      // Attach user info to request
      req.user = {
        userId: decoded.userId
      };

      next();
    } catch (error) {
      logger.error('Authentication error', { error: error.message });
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
  }

  async optionalAuth(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
          const decoded = await authService.verifyToken(token);
          req.user = {
            userId: decoded.userId
          };
        } catch (error) {
          // Continue without authentication
          req.user = null;
        }
      } else {
        req.user = null;
      }

      next();
    } catch (error) {
      next();
    }
  }

  async requireSeller(req, res, next) {
    try {
      if (!req.user || !req.user.userId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      const User = require('../models/User');
      const user = await User.findById(req.user.userId);

      if (!user || user.accountStatus !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'Account not authorized to sell products'
        });
      }

      next();
    } catch (error) {
      logger.error('Seller check error', { error: error.message });
      return res.status(500).json({
        success: false,
        message: 'Authorization check failed'
      });
    }
  }
}

module.exports = new AuthMiddleware();

