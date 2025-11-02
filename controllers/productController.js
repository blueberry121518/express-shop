const productService = require('../services/productService');
const logger = require('../utils/logger');

class ProductController {
  async createProduct(req, res) {
    try {
      const productData = req.body;
      const sellerId = req.user.userId; // From auth middleware

      const product = await productService.createProduct(productData, sellerId);

      res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: product
      });
    } catch (error) {
      logger.error('Product creation error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to create product'
      });
    }
  }

  async getProductFeed(req, res) {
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
      logger.error('Feed fetch error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to fetch feed'
      });
    }
  }

  async getProductById(req, res) {
    try {
      const productId = req.params.id;
      const product = await productService.getProductById(productId);

      res.status(200).json({
        success: true,
        data: product
      });
    } catch (error) {
      logger.error('Product fetch error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to fetch product'
      });
    }
  }

  async updateProductStock(req, res) {
    try {
      const { productId, quantity } = req.body;
      const sellerId = req.user.userId;

      const product = await productService.updateProductStock(productId, quantity);

      res.status(200).json({
        success: true,
        message: 'Stock updated successfully',
        data: product
      });
    } catch (error) {
      logger.error('Stock update error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to update stock'
      });
    }
  }
}

module.exports = new ProductController();

