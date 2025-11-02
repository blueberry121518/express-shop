const cartService = require('../services/cartService');
const logger = require('../utils/logger');

class CartController {
  async addItem(req, res) {
    try {
      const userId = req.user.userId;
      const { productId, quantity, variation } = req.body;

      const cart = await cartService.addItemToCart(userId, productId, quantity, variation);

      res.status(200).json({
        success: true,
        message: 'Item added to cart',
        data: cart
      });
    } catch (error) {
      logger.error('Add item error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to add item to cart'
      });
    }
  }

  async removeItem(req, res) {
    try {
      const userId = req.user.userId;
      const { productId, variation } = req.body;

      const cart = await cartService.removeItemFromCart(userId, productId, variation);

      res.status(200).json({
        success: true,
        message: 'Item removed from cart',
        data: cart
      });
    } catch (error) {
      logger.error('Remove item error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to remove item from cart'
      });
    }
  }

  async updateQuantity(req, res) {
    try {
      const userId = req.user.userId;
      const { productId, quantity, variation } = req.body;

      const cart = await cartService.updateCartItemQuantity(userId, productId, quantity, variation);

      res.status(200).json({
        success: true,
        message: 'Quantity updated',
        data: cart
      });
    } catch (error) {
      logger.error('Update quantity error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to update quantity'
      });
    }
  }

  async getCart(req, res) {
    try {
      const userId = req.user.userId;

      const cartData = await cartService.getCartWithTotals(userId);

      res.status(200).json({
        success: true,
        data: cartData
      });
    } catch (error) {
      logger.error('Get cart error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to fetch cart'
      });
    }
  }

  async applyPromoCode(req, res) {
    try {
      const userId = req.user.userId;
      const { code } = req.body;

      const cart = await cartService.applyPromoCode(userId, code);

      res.status(200).json({
        success: true,
        message: 'Promo code applied',
        data: cart
      });
    } catch (error) {
      logger.error('Apply promo code error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to apply promo code'
      });
    }
  }

  async clearCart(req, res) {
    try {
      const userId = req.user.userId;

      const cart = await cartService.clearCart(userId);

      res.status(200).json({
        success: true,
        message: 'Cart cleared',
        data: cart
      });
    } catch (error) {
      logger.error('Clear cart error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to clear cart'
      });
    }
  }

  async syncInventory(req, res) {
    try {
      const userId = req.user.userId;

      const result = await cartService.syncCartWithInventory(userId);

      res.status(200).json({
        success: true,
        message: 'Cart synced with inventory',
        data: result
      });
    } catch (error) {
      logger.error('Sync inventory error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to sync inventory'
      });
    }
  }
}

module.exports = new CartController();

