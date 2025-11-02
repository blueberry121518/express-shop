const authService = require('../services/authService');
const logger = require('../utils/logger');

class AuthController {
  async register(req, res) {
    try {
      const userData = req.body;
      const result = await authService.register(userData);

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: result
      });
    } catch (error) {
      logger.error('Registration error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Registration failed'
      });
    }
  }

  async login(req, res) {
    try {
      const { emailOrUsername, password } = req.body;
      const result = await authService.login(emailOrUsername, password);

      res.status(200).json({
        success: true,
        message: 'Login successful',
        data: result
      });
    } catch (error) {
      logger.error('Login error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Login failed'
      });
    }
  }

  async refreshToken(req, res) {
    try {
      const { refreshToken } = req.body;
      const tokens = await authService.refreshToken(refreshToken);

      res.status(200).json({
        success: true,
        data: tokens
      });
    } catch (error) {
      logger.error('Token refresh error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Token refresh failed'
      });
    }
  }

  async logout(req, res) {
    try {
      const userId = req.user.userId;
      const { refreshToken } = req.body;
      const result = await authService.logout(userId, refreshToken);

      res.status(200).json(result);
    } catch (error) {
      logger.error('Logout error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Logout failed'
      });
    }
  }

  async getProfile(req, res) {
    try {
      const userId = req.user.userId;
      const User = require('../models/User');
      const user = await User.findById(userId);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(200).json({
        success: true,
        data: authService.sanitizeUser(user)
      });
    } catch (error) {
      logger.error('Get profile error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to fetch profile'
      });
    }
  }

  async updateProfile(req, res) {
    try {
      const userId = req.user.userId;
      const updateData = req.body;
      const user = await authService.updateProfile(userId, updateData);

      res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        data: user
      });
    } catch (error) {
      logger.error('Profile update error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to update profile'
      });
    }
  }

  async changePassword(req, res) {
    try {
      const userId = req.user.userId;
      const { currentPassword, newPassword } = req.body;
      const result = await authService.changePassword(userId, currentPassword, newPassword);

      res.status(200).json(result);
    } catch (error) {
      logger.error('Password change error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to change password'
      });
    }
  }
}

module.exports = new AuthController();

