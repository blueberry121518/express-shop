const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const authMiddleware = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimiter = require('../middleware/rateLimiter');

router.post('/',
  authMiddleware.authenticateToken.bind(authMiddleware),
  rateLimiter.createLimiter('create'),
  validationMiddleware.validateReview(),
  reviewController.createReview.bind(reviewController)
);

router.get('/product/:productId',
  validationMiddleware.validateObjectId(),
  reviewController.getProductReviews.bind(reviewController)
);

router.post('/:id/helpful',
  authMiddleware.authenticateToken.bind(authMiddleware),
  validationMiddleware.validateObjectId(),
  reviewController.markAsHelpful.bind(reviewController)
);

router.post('/:id/report',
  authMiddleware.authenticateToken.bind(authMiddleware),
  validationMiddleware.validateObjectId(),
  reviewController.reportReview.bind(reviewController)
);

module.exports = router;

