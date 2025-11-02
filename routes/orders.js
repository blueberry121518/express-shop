const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const authMiddleware = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimiter = require('../middleware/rateLimiter');

router.post('/',
  authMiddleware.authenticateToken.bind(authMiddleware),
  rateLimiter.createLimiter('create'),
  validationMiddleware.validateOrder(),
  orderController.createOrderFromCart.bind(orderController)
);

router.get('/',
  authMiddleware.authenticateToken.bind(authMiddleware),
  orderController.getUserOrders.bind(orderController)
);

router.get('/:id',
  authMiddleware.authenticateToken.bind(authMiddleware),
  validationMiddleware.validateObjectId(),
  orderController.getOrderById.bind(orderController)
);

router.put('/:id/status',
  authMiddleware.authenticateToken.bind(authMiddleware),
  validationMiddleware.validateObjectId(),
  orderController.updateOrderStatus.bind(orderController)
);

router.post('/:id/cancel',
  authMiddleware.authenticateToken.bind(authMiddleware),
  validationMiddleware.validateObjectId(),
  orderController.cancelOrder.bind(orderController)
);

module.exports = router;

