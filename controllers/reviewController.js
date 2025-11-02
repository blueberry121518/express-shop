const reviewService = require('../services/reviewService');
const logger = require('../utils/logger');

class ReviewController {
  async createReview(req, res) {
    try {
      const userId = req.user.userId;
      const reviewData = {
        productId: req.body.productId,
        orderId: req.body.orderId,
        rating: req.body.rating,
        title: req.body.title,
        comment: req.body.comment,
        images: req.body.images
      };

      const review = await reviewService.createReview(reviewData, userId);

      res.status(201).json({
        success: true,
        message: 'Review created successfully',
        data: review
      });
    } catch (error) {
      logger.error('Review creation error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to create review'
      });
    }
  }

  async getProductReviews(req, res) {
    try {
      const productId = req.params.productId;
      const filters = {
        rating: parseInt(req.query.rating),
        verifiedOnly: req.query.verifiedOnly === 'true',
        sortBy: req.query.sortBy || 'recent',
        page: req.query.page || 1,
        limit: req.query.limit || 20
      };

      const reviews = await reviewService.getProductReviews(productId, filters);

      res.status(200).json({
        success: true,
        data: reviews,
        count: reviews.length
      });
    } catch (error) {
      logger.error('Reviews fetch error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to fetch reviews'
      });
    }
  }

  async markAsHelpful(req, res) {
    try {
      const reviewId = req.params.id;
      const userId = req.user.userId;

      const review = await reviewService.markReviewAsHelpful(reviewId, userId);

      res.status(200).json({
        success: true,
        message: 'Review marked as helpful',
        data: review
      });
    } catch (error) {
      logger.error('Mark helpful error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to mark review as helpful'
      });
    }
  }

  async reportReview(req, res) {
    try {
      const reviewId = req.params.id;
      const userId = req.user.userId;
      const { reason } = req.body;

      const result = await reviewService.reportReview(reviewId, userId, reason);

      res.status(200).json(result);
    } catch (error) {
      logger.error('Report review error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to report review'
      });
    }
  }
}

module.exports = new ReviewController();

