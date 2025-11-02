const User = require('../models/User');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cache = require('../utils/cache');
const logger = require('../utils/logger');
const { ValidationService } = require('../utils/validation');

class AuthService {
  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
    this.jwtExpiry = process.env.JWT_EXPIRY || '7d';
  }

  async register(userData) {
    try {
      logger.info('User registration attempt', { email: userData.email });

      // Validate input
      this.validateRegistrationData(userData);

      // Check if user exists
      const existingUser = await this.checkExistingUser(userData.email, userData.username);
      if (existingUser) {
        throw new Error('User already exists');
      }

      // Create user
      const user = new User({
        username: userData.username,
        email: userData.email,
        password: userData.password,
        profilePicture: userData.profilePicture || '',
        bio: userData.bio || ''
      });

      const savedUser = await user.save();

      // Generate tokens
      const tokens = await this.generateAuthTokens(savedUser._id);

      // Create welcome notification
      await this.createWelcomeNotification(savedUser._id);

      // Log analytics
      await this.logUserRegistration(savedUser);

      logger.info('User registered successfully', { userId: savedUser._id });
      return {
        user: this.sanitizeUser(savedUser),
        tokens
      };
    } catch (error) {
      logger.error('Registration error', { error: error.message });
      throw error;
    }
  }

  validateRegistrationData(userData) {
    const { username, email, password } = userData;

    if (!username || username.length < 3) {
      throw new Error('Username must be at least 3 characters');
    }

    ValidationService.validateEmail(email);
    ValidationService.validatePassword(password);

    return true;
  }

  async checkExistingUser(email, username) {
    const user = await User.findOne({
      $or: [{ email }, { username }]
    });

    return user;
  }

  async generateAuthTokens(userId) {
    const accessToken = this.generateAccessToken(userId);
    const refreshToken = this.generateRefreshToken(userId);

    // Store refresh token in cache
    await cache.set(`refresh_token:${userId}`, refreshToken, 7 * 24 * 60 * 60); // 7 days

    return {
      accessToken,
      refreshToken
    };
  }

  generateAccessToken(userId) {
    return jwt.sign(
      { userId, type: 'access' },
      this.jwtSecret,
      { expiresIn: '15m' }
    );
  }

  generateRefreshToken(userId) {
    return jwt.sign(
      { userId, type: 'refresh' },
      this.jwtSecret,
      { expiresIn: this.jwtExpiry }
    );
  }

  async createWelcomeNotification(userId) {
    // Would create notification in real system
    logger.debug('Welcome notification created', { userId });
  }

  async logUserRegistration(user) {
    logger.info('User registration logged', {
      userId: user._id,
      timestamp: new Date()
    });
  }

  async login(emailOrUsername, password) {
    try {
      logger.info('Login attempt', { emailOrUsername });

      // Find user
      const user = await this.findUserByEmailOrUsername(emailOrUsername);
      if (!user) {
        throw new Error('Invalid credentials');
      }

      // Validate password
      const isValidPassword = await user.comparePassword(password);
      if (!isValidPassword) {
        throw new Error('Invalid credentials');
      }

      // Check account status
      if (user.accountStatus !== 'active') {
        throw new Error('Account is suspended or banned');
      }

      // Generate tokens
      const tokens = await this.generateAuthTokens(user._id);

      // Update last login
      await this.updateLastLogin(user._id);

      // Log login activity
      await this.logLoginActivity(user._id);

      // Check for suspicious activity
      await this.checkSuspiciousActivity(user._id);

      logger.info('Login successful', { userId: user._id });
      return {
        user: this.sanitizeUser(user),
        tokens
      };
    } catch (error) {
      logger.error('Login error', { error: error.message });
      throw error;
    }
  }

  async findUserByEmailOrUsername(identifier) {
    return await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier }
      ]
    });
  }

  async updateLastLogin(userId) {
    await User.findByIdAndUpdate(userId, {
      lastLogin: new Date()
    });
  }

  async logLoginActivity(userId) {
    logger.debug('Login activity logged', { userId, timestamp: new Date() });
  }

  async checkSuspiciousActivity(userId) {
    // Check for unusual login patterns
    const recentLogins = await cache.get(`login_history:${userId}`);
    if (!recentLogins) {
      await cache.set(`login_history:${userId}`, [new Date()], 86400);
      return;
    }

    const suspiciousLogins = recentLogins.filter(login => {
      const timeDiff = Date.now() - new Date(login).getTime();
      return timeDiff < 5 * 60 * 1000; // Less than 5 minutes
    });

    if (suspiciousLogins.length > 3) {
      logger.warn('Suspicious login activity detected', { userId });
    }

    recentLogins.push(new Date());
    await cache.set(`login_history:${userId}`, recentLogins.slice(-10), 86400);
  }

  async refreshToken(refreshToken) {
    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, this.jwtSecret);
      
      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }

      // Check if token exists in cache
      const storedToken = await cache.get(`refresh_token:${decoded.userId}`);
      if (storedToken !== refreshToken) {
        throw new Error('Token not found or expired');
      }

      // Check if user still exists
      const user = await User.findById(decoded.userId);
      if (!user || user.accountStatus !== 'active') {
        throw new Error('User not found or inactive');
      }

      // Generate new tokens
      const tokens = await this.generateAuthTokens(user._id);

      return tokens;
    } catch (error) {
      logger.error('Token refresh error', { error: error.message });
      throw error;
    }
  }

  async verifyToken(token) {
    try {
      const decoded = jwt.verify(token, this.jwtSecret);
      
      if (decoded.type !== 'access') {
        throw new Error('Invalid token type');
      }

      // Check if user still exists
      const user = await User.findById(decoded.userId);
      if (!user || user.accountStatus !== 'active') {
        throw new Error('User not found or inactive');
      }

      return decoded;
    } catch (error) {
      logger.error('Token verification error', { error: error.message });
      throw error;
    }
  }

  async logout(userId, refreshToken) {
    try {
      // Remove refresh token from cache
      await cache.delete(`refresh_token:${userId}`);
      
      // Log logout activity
      await this.logLogoutActivity(userId);

      return { success: true };
    } catch (error) {
      logger.error('Logout error', { error: error.message });
      throw error;
    }
  }

  async logLogoutActivity(userId) {
    logger.debug('Logout activity logged', { userId, timestamp: new Date() });
  }

  sanitizeUser(user) {
    return {
      id: user._id,
      username: user.username,
      email: user.email,
      profilePicture: user.profilePicture,
      bio: user.bio,
      preferences: user.preferences
    };
  }

  async updateProfile(userId, updateData) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Validate and update fields
      if (updateData.email && updateData.email !== user.email) {
        ValidationService.validateEmail(updateData.email);
        const existing = await User.findOne({ email: updateData.email });
        if (existing) {
          throw new Error('Email already in use');
        }
        user.email = updateData.email;
      }

      if (updateData.bio) {
        user.bio = ValidationService.sanitizeInput(updateData.bio);
      }

      if (updateData.profilePicture) {
        user.profilePicture = updateData.profilePicture;
      }

      await user.save();

      // Invalidate cache
      await cache.deletePattern(`user:${userId}:*`);

      return this.sanitizeUser(user);
    } catch (error) {
      logger.error('Profile update error', { error: error.message });
      throw error;
    }
  }

  async changePassword(userId, currentPassword, newPassword) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isValid = await user.comparePassword(currentPassword);
      if (!isValid) {
        throw new Error('Current password is incorrect');
      }

      // Validate new password
      ValidationService.validatePassword(newPassword);

      // Update password
      user.password = newPassword;
      await user.save();

      // Invalidate all sessions
      await cache.delete(`refresh_token:${userId}`);

      logger.info('Password changed successfully', { userId });
      return { success: true };
    } catch (error) {
      logger.error('Password change error', { error: error.message });
      throw error;
    }
  }
}

module.exports = new AuthService();

