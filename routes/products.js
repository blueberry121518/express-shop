const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimiter = require('../middleware/rateLimiter');

router.post('/',
  authMiddleware.authenticateToken.bind(authMiddleware),
  authMiddleware.requireSeller.bind(authMiddleware),
  rateLimiter.createLimiter('create'),
  validationMiddleware.validateProduct(),
  productController.createProduct.bind(productController)
);

router.get('/feed',
  authMiddleware.optionalAuth.bind(authMiddleware),
  productController.getProductFeed.bind(productController)
);

router.get('/:id',
  validationMiddleware.validateObjectId(),
  productController.getProductById.bind(productController)
);

router.put('/stock',
  authMiddleware.authenticateToken.bind(authMiddleware),
  authMiddleware.requireSeller.bind(authMiddleware),
  productController.updateProductStock.bind(productController)
);

module.exports = router;

