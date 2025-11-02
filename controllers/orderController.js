const orderService = require('../services/orderService');
const logger = require('../utils/logger');

class OrderController {
  async createOrderFromCart(req, res) {
    try {
      const userId = req.user.userId;
      const { shippingAddress, paymentMethod, promoCode } = req.body;

      const order = await orderService.createOrderFromCart(
        userId,
        shippingAddress,
        paymentMethod,
        promoCode
      );

      res.status(201).json({
        success: true,
        message: 'Order created successfully',
        data: order
      });
    } catch (error) {
      logger.error('Order creation error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to create order'
      });
    }
  }

  async getUserOrders(req, res) {
    try {
      const userId = req.user.userId;
      const { page, limit, status } = req.query;

      const orders = await orderService.getUserOrders(userId, { page, limit, status });

      res.status(200).json({
        success: true,
        data: orders,
        count: orders.length
      });
    } catch (error) {
      logger.error('Orders fetch error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to fetch orders'
      });
    }
  }

  async getOrderById(req, res) {
    try {
      const orderId = req.params.id;
      const userId = req.user.userId;

      const order = await orderService.getOrderById(orderId, userId);

      res.status(200).json({
        success: true,
        data: order
      });
    } catch (error) {
      logger.error('Order fetch error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to fetch order'
      });
    }
  }

  async updateOrderStatus(req, res) {
    try {
      const orderId = req.params.id;
      const { status, trackingNumber, reason } = req.body;
      const userId = req.user.userId;

      const metadata = { trackingNumber, reason };
      const order = await orderService.updateOrderStatus(orderId, status, userId, metadata);

      res.status(200).json({
        success: true,
        message: 'Order status updated successfully',
        data: order
      });
    } catch (error) {
      logger.error('Order status update error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to update order status'
      });
    }
  }

  async cancelOrder(req, res) {
    try {
      const orderId = req.params.id;
      const userId = req.user.userId;
      const { reason } = req.body;

      const order = await orderService.updateOrderStatus(orderId, 'cancelled', userId, { reason });

      res.status(200).json({
        success: true,
        message: 'Order cancelled successfully',
        data: order
      });
    } catch (error) {
      logger.error('Order cancellation error', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to cancel order'
      });
    }
  }
}

module.exports = new OrderController();

