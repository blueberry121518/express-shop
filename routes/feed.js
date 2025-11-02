const express = require('express');
const router = express.Router();
const productService = require('../services/productService');
const authMiddleware = require('../middleware/auth');

router.get('/personalized',
  authMiddleware.optionalAuth.bind(authMiddleware),
  async (req, res) => {
    try {
      const userId = req.user?.userId;
      const filters = {
        category: req.query.category,
        minPrice: parseFloat(req.query.minPrice),
        maxPrice: parseFloat(req.query.maxPrice)
      };

      const feed = await productService.getProductFeed(userId, filters);

      res.status(200).json({
        success: true,
        data: feed,
        count: feed.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to fetch feed'
      });
    }
  }
);

module.exports = router;

