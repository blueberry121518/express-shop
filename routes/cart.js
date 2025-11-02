const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const authMiddleware = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimiter = require('../middleware/rateLimiter');

router.post('/items',
  authMiddleware.authenticateToken.bind(authMiddleware),
  rateLimiter.createLimiter('create'),
  validationMiddleware.validateCartItem(),
  cartController.addItem.bind(cartController)
);

router.delete('/items',
  authMiddleware.authenticateToken.bind(authMiddleware),
  cartController.removeItem.bind(cartController)
);

router.put('/items/quantity',
  authMiddleware.authenticateToken.bind(authMiddleware),
  validationMiddleware.validateCartItem(),
  cartController.updateQuantity.bind(cartController)
);

router.get('/',
  authMiddleware.authenticateToken.bind(authMiddleware),
  cartController.getCart.bind(cartController)
);

router.post('/promo',
  authMiddleware.authenticateToken.bind(authMiddleware),
  cartController.applyPromoCode.bind(cartController)
);

router.delete('/',
  authMiddleware.authenticateToken.bind(authMiddleware),
  cartController.clearCart.bind(cartController)
);

router.post('/sync',
  authMiddleware.authenticateToken.bind(authMiddleware),
  cartController.syncInventory.bind(cartController)
);

module.exports = router;

