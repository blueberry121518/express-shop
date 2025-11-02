const { ValidationService, ValidationError } = require('../utils/validation');

class ValidationMiddleware {
  validateRegister() {
    return (req, res, next) => {
      try {
        const { username, email, password } = req.body;

        if (!username) {
          throw new ValidationError('Username is required');
        }
        if (username.length < 3 || username.length > 30) {
          throw new ValidationError('Username must be between 3 and 30 characters');
        }

        ValidationService.validateEmail(email);
        ValidationService.validatePassword(password);

        next();
      } catch (error) {
        res.status(error.statusCode || 400).json({
          success: false,
          message: error.message
        });
      }
    };
  }

  validateLogin() {
    return (req, res, next) => {
      try {
        const { emailOrUsername, password } = req.body;

        if (!emailOrUsername) {
          throw new ValidationError('Email or username is required');
        }
        if (!password) {
          throw new ValidationError('Password is required');
        }

        next();
      } catch (error) {
        res.status(error.statusCode || 400).json({
          success: false,
          message: error.message
        });
      }
    };
  }

  validateProduct() {
    return (req, res, next) => {
      try {
        const { title, description, price, stock, category, images } = req.body;

        if (!title || title.length < 3) {
          throw new ValidationError('Title is required and must be at least 3 characters');
        }
        if (!description || description.length < 10) {
          throw new ValidationError('Description is required and must be at least 10 characters');
        }

        ValidationService.validatePrice(price);
        ValidationService.validateStock(stock);

        if (!category) {
          throw new ValidationError('Category is required');
        }

        if (!images || !Array.isArray(images) || images.length === 0) {
          throw new ValidationError('At least one image is required');
        }

        next();
      } catch (error) {
        res.status(error.statusCode || 400).json({
          success: false,
          message: error.message
        });
      }
    };
  }

  validateCartItem() {
    return (req, res, next) => {
      try {
        const { productId, quantity } = req.body;

        ValidationService.validateMongoId(productId);

        if (!quantity || quantity < 1) {
          throw new ValidationError('Quantity must be at least 1');
        }

        next();
      } catch (error) {
        res.status(error.statusCode || 400).json({
          success: false,
          message: error.message
        });
      }
    };
  }

  validateOrder() {
    return (req, res, next) => {
      try {
        const { shippingAddress, paymentMethod } = req.body;

        ValidationService.validateAddress(shippingAddress);

        if (!paymentMethod) {
          throw new ValidationError('Payment method is required');
        }

        next();
      } catch (error) {
        res.status(error.statusCode || 400).json({
          success: false,
          message: error.message
        });
      }
    };
  }

  validateReview() {
    return (req, res, next) => {
      try {
        const { productId, rating, comment } = req.body;

        ValidationService.validateMongoId(productId);
        ValidationService.validateRating(rating);

        if (!comment || comment.length < 5) {
          throw new ValidationError('Comment must be at least 5 characters');
        }

        next();
      } catch (error) {
        res.status(error.statusCode || 400).json({
          success: false,
          message: error.message
        });
      }
    };
  }

  validateObjectId() {
    return (req, res, next) => {
      try {
        const id = req.params.id;
        ValidationService.validateMongoId(id);
        next();
      } catch (error) {
        res.status(error.statusCode || 400).json({
          success: false,
          message: error.message
        });
      }
    };
  }
}

module.exports = new ValidationMiddleware();

