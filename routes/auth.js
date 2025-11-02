const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimiter = require('../middleware/rateLimiter');

router.post('/register',
  rateLimiter.createLimiter('auth'),
  validationMiddleware.validateRegister(),
  authController.register.bind(authController)
);

router.post('/login',
  rateLimiter.createLimiter('auth'),
  validationMiddleware.validateLogin(),
  authController.login.bind(authController)
);

router.post('/refresh',
  authController.refreshToken.bind(authController)
);

router.post('/logout',
  authMiddleware.authenticateToken.bind(authMiddleware),
  authController.logout.bind(authController)
);

router.get('/profile',
  authMiddleware.authenticateToken.bind(authMiddleware),
  authController.getProfile.bind(authController)
);

router.put('/profile',
  authMiddleware.authenticateToken.bind(authMiddleware),
  authController.updateProfile.bind(authController)
);

router.post('/change-password',
  authMiddleware.authenticateToken.bind(authMiddleware),
  authController.changePassword.bind(authController)
);

module.exports = router;

