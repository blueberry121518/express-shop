const validator = require('validator');

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
  }
}

class ValidationService {
  static validateEmail(email) {
    if (!email || typeof email !== 'string') {
      throw new ValidationError('Email is required and must be a string');
    }
    if (!validator.isEmail(email)) {
      throw new ValidationError('Invalid email format');
    }
    return true;
  }

  static validatePassword(password) {
    if (!password || typeof password !== 'string') {
      throw new ValidationError('Password is required and must be a string');
    }
    if (password.length < 8) {
      throw new ValidationError('Password must be at least 8 characters long');
    }
    if (!validator.isStrongPassword(password, { minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1 })) {
      throw new ValidationError('Password must contain at least one uppercase letter, one lowercase letter, and one number');
    }
    return true;
  }

  static validatePrice(price) {
    if (typeof price !== 'number' || isNaN(price)) {
      throw new ValidationError('Price must be a valid number');
    }
    if (price < 0) {
      throw new ValidationError('Price cannot be negative');
    }
    if (price > 1000000) {
      throw new ValidationError('Price cannot exceed $1,000,000');
    }
    return true;
  }

  static validateStock(stock) {
    if (!Number.isInteger(stock) || stock < 0) {
      throw new ValidationError('Stock must be a non-negative integer');
    }
    return true;
  }

  static validateRating(rating) {
    if (typeof rating !== 'number' || rating < 1 || rating > 5) {
      throw new ValidationError('Rating must be a number between 1 and 5');
    }
    return true;
  }

  static validateMongoId(id) {
    if (!id) {
      throw new ValidationError('ID is required');
    }
    if (!validator.isMongoId(id)) {
      throw new ValidationError('Invalid ID format');
    }
    return true;
  }

  static validateAddress(address) {
    if (!address) {
      throw new ValidationError('Address is required');
    }
    const required = ['street', 'city', 'state', 'zipCode', 'country', 'phone'];
    for (const field of required) {
      if (!address[field]) {
        throw new ValidationError(`${field} is required in address`);
      }
    }
    if (!validator.isPostalCode(address.zipCode, 'US')) {
      throw new ValidationError('Invalid zip code format');
    }
    if (!validator.isMobilePhone(address.phone, 'en-US')) {
      throw new ValidationError('Invalid phone number format');
    }
    return true;
  }

  static sanitizeInput(input) {
    if (typeof input === 'string') {
      return validator.trim(validator.escape(input));
    }
    return input;
  }

  static validatePagination(page, limit) {
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 20;
    
    if (pageNum < 1) {
      throw new ValidationError('Page must be greater than 0');
    }
    if (limitNum < 1 || limitNum > 100) {
      throw new ValidationError('Limit must be between 1 and 100');
    }
    return { page: pageNum, limit: limitNum };
  }
}

module.exports = { ValidationService, ValidationError };

