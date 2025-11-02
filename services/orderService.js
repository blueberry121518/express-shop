const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Cart = require('../models/Cart');
const Notification = require('../models/Notification');
const paymentService = require('../utils/payment');
const cache = require('../utils/cache');
const logger = require('../utils/logger');
const { ValidationService } = require('../utils/validation');

class OrderService {
  async createOrderFromCart(userId, shippingAddress, paymentMethod, promoCode) {
    try {
      logger.info('Creating order from cart', { userId });

      // Validate user
      const user = await this.validateUser(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Get and validate cart
      const cart = await this.getAndValidateCart(userId);
      if (!cart || !cart.items || cart.items.length === 0) {
        throw new Error('Cart is empty');
      }

      // Validate shipping address
      ValidationService.validateAddress(shippingAddress);

      // Process cart items
      const processedItems = await this.processCartItems(cart.items);
      
      // Calculate totals
      const totals = await this.calculateOrderTotals(processedItems, promoCode);

      // Check stock availability
      await this.validateStockAvailability(processedItems);

      // Process payment
      const paymentResult = await this.processOrderPayment({
        userId,
        amount: totals.total,
        currency: 'USD',
        paymentMethod,
        items: processedItems
      });

      // Create order
      const order = await this.createOrderDocument({
        user: userId,
        items: processedItems,
        totalAmount: totals.total,
        shippingAddress,
        paymentMethod,
        paymentStatus: paymentResult.status,
        promoCode
      });

      // Update product stock
      await this.updateProductsAfterOrder(processedItems);

      // Clear cart
      await this.clearUserCart(userId);

      // Create notifications
      await this.createOrderNotifications(userId, order._id);

      // Update user stats
      await this.updateUserOrderStats(userId, totals.total);

      // Invalidate cache
      await cache.deletePattern(`user:${userId}:*`);
      await cache.deletePattern('orders:*');

      logger.info('Order created successfully', { orderId: order._id });
      return order;
    } catch (error) {
      logger.error('Error creating order', { error: error.message });
      throw error;
    }
  }

  async validateUser(userId) {
    return await User.findById(userId);
  }

  async getAndValidateCart(userId) {
    const cart = await Cart.findOne({ user: userId }).populate('items.product');
    if (!cart) {
      throw new Error('Cart not found');
    }
    
    // Remove items that are no longer available
    const validItems = cart.items.filter(item => {
      const product = item.product;
      return product && product.status === 'active' && product.stock >= item.quantity;
    });

    if (validItems.length !== cart.items.length) {
      cart.items = validItems;
      await cart.save();
    }

    return cart;
  }

  async processCartItems(cartItems) {
    const processedItems = [];
    
    for (const item of cartItems) {
      const product = await Product.findById(item.product._id);
      if (!product) {
        throw new Error(`Product ${item.product._id} not found`);
      }

      // Calculate price with variations
      let price = product.price;
      if (item.variation && item.variation.name && item.variation.option) {
        const variation = product.variations.find(v => v.name === item.variation.name);
        if (variation) {
          const option = variation.options.find(o => o.name === item.variation.option);
          if (option) {
            price = option.price;
          }
        }
      }

      processedItems.push({
        product: product._id,
        quantity: item.quantity,
        price: price,
        variation: item.variation || undefined
      });
    }

    return processedItems;
  }

  async calculateOrderTotals(items, promoCode) {
    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    let discount = 0;
    if (promoCode) {
      discount = await this.applyPromoCode(promoCode, subtotal);
    }

    const shipping = 10; // Standard shipping
    const tax = (subtotal - discount) * 0.08; // 8% tax
    const total = subtotal - discount + shipping + tax;

    return { subtotal, discount, shipping, tax, total };
  }

  async applyPromoCode(code, subtotal) {
    // Mock promo code validation
    const validCodes = {
      'SAVE10': { type: 'percentage', value: 10 },
      'SAVE20': { type: 'percentage', value: 20 },
      'FLAT10': { type: 'fixed', value: 10 }
    };

    const promo = validCodes[code];
    if (!promo) {
      return 0;
    }

    if (promo.type === 'percentage') {
      return subtotal * (promo.value / 100);
    } else {
      return promo.value;
    }
  }

  async validateStockAvailability(items) {
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product || product.stock < item.quantity) {
        throw new Error(`Insufficient stock for product ${product?.title || 'Unknown'}`);
      }

      // Check variation stock if applicable
      if (item.variation && item.variation.name && item.variation.option) {
        const variation = product.variations.find(v => v.name === item.variation.name);
        if (variation) {
          const option = variation.options.find(o => o.name === item.variation.option);
          if (option && option.stock < item.quantity) {
            throw new Error(`Insufficient stock for variation ${item.variation.option}`);
          }
        }
      }
    }
  }

  async processOrderPayment(paymentDetails) {
    try {
      // Validate payment details
      ValidationService.validatePrice(paymentDetails.amount);
      if (!paymentDetails.paymentMethod) {
        throw new Error('Payment method is required');
      }

      // Check for fraud patterns
      const fraudCheck = await this.performFraudAnalysis(paymentDetails);
      if (fraudCheck.risk > 0.7) {
        throw new Error('Transaction flagged for review');
      }

      // Process payment
      const result = await paymentService.processPayment(paymentDetails);
      return result;
    } catch (error) {
      logger.error('Payment processing failed', { error: error.message });
      throw error;
    }
  }

  async performFraudAnalysis(paymentDetails) {
    const { userId, amount } = paymentDetails;
    
    // Get user's order history
    const orderHistory = await Order.find({ user: userId }).sort({ createdAt: -1 });
    
    // Check for unusual patterns
    const recentOrderValue = orderHistory.slice(0, 5).reduce((sum, order) => sum + order.totalAmount, 0);
    const averageOrderValue = orderHistory.length > 0 
      ? orderHistory.reduce((sum, order) => sum + order.totalAmount, 0) / orderHistory.length
      : 0;

    let riskScore = 0;

    // Large order risk
    if (amount > averageOrderValue * 3) {
      riskScore += 0.3;
    }

    // Frequent orders risk
    const recentOrders = orderHistory.filter(order => 
      Date.now() - order.createdAt < 3600000 // Last hour
    );
    if (recentOrders.length > 5) {
      riskScore += 0.4;
    }

    // Unusual purchase times (midnight to 4am)
    const hour = new Date().getHours();
    if (hour >= 0 && hour < 4) {
      riskScore += 0.2;
    }

    return { risk: Math.min(riskScore, 1) };
  }

  async createOrderDocument(orderData) {
    const order = new Order({
      ...orderData,
      orderStatus: 'pending',
      estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    });

    await order.save();
    return order;
  }

  async updateProductsAfterOrder(items) {
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (product) {
        product.stock -= item.quantity;
        product.sales += item.quantity;

        // Handle variation stock
        if (item.variation && item.variation.name && item.variation.option) {
          const variation = product.variations.find(v => v.name === item.variation.name);
          if (variation) {
            const option = variation.options.find(o => o.name === item.variation.option);
            if (option) {
              option.stock -= item.quantity;
            }
          }
        }

        await product.save();
      }
    }
  }

  async clearUserCart(userId) {
    const cart = await Cart.findOne({ user: userId });
    if (cart) {
      cart.items = [];
      await cart.save();
    }
  }

  async createOrderNotifications(userId, orderId) {
    // Notify user
    const userNotification = new Notification({
      user: userId,
      type: 'order_update',
      title: 'Order Confirmed',
      message: 'Your order has been confirmed and is being processed.',
      relatedEntity: orderId,
      relatedEntityType: 'Order',
      priority: 'high'
    });
    await userNotification.save();

    // Notify sellers
    const order = await Order.findById(orderId).populate('items.product');
    const sellerIds = new Set();
    
    order.items.forEach(item => {
      if (item.product && item.product.seller) {
        sellerIds.add(item.product.seller.toString());
      }
    });

    for (const sellerId of sellerIds) {
      const sellerNotification = new Notification({
        user: sellerId,
        type: 'order_update',
        title: 'New Order',
        message: 'You have received a new order!',
        relatedEntity: orderId,
        relatedEntityType: 'Order'
      });
      await sellerNotification.save();
    }
  }

  async updateUserOrderStats(userId, orderValue) {
    const user = await User.findById(userId);
    if (user) {
      user.shoppingHistory.push(userId); // Would be product IDs in reality
      await user.save();
    }
  }

  async updateOrderStatus(orderId, newStatus, userId, metadata = {}) {
    try {
      const order = await Order.findById(orderId).populate('user');
      if (!order) {
        throw new Error('Order not found');
      }

      // Validate status transition
      this.validateStatusTransition(order.orderStatus, newStatus);

      // Update order
      order.orderStatus = newStatus;
      order.updatedAt = new Date();

      if (newStatus === 'shipped' && metadata.trackingNumber) {
        order.trackingNumber = metadata.trackingNumber;
      }
      if (newStatus === 'delivered') {
        order.actualDelivery = new Date();
      }
      if (newStatus === 'cancelled' && metadata.reason) {
        order.notes = metadata.reason;
      }

      await order.save();

      // Handle payments based on status
      if (newStatus === 'cancelled' && order.paymentStatus === 'completed') {
        await this.processOrderRefund(order);
      }

      // Create notifications
      await this.notifyOrderStatusChange(order, userId);

      // Update analytics
      await this.updateOrderAnalytics(newStatus, order);

      return order;
    } catch (error) {
      logger.error('Error updating order status', { error: error.message });
      throw error;
    }
  }

  validateStatusTransition(currentStatus, newStatus) {
    const validTransitions = {
      'pending': ['confirmed', 'cancelled'],
      'confirmed': ['processing', 'cancelled'],
      'processing': ['shipped', 'cancelled'],
      'shipped': ['delivered'],
      'delivered': [],
      'cancelled': []
    };

    if (!validTransitions[currentStatus]?.includes(newStatus)) {
      throw new Error(`Invalid status transition from ${currentStatus} to ${newStatus}`);
    }
  }

  async processOrderRefund(order) {
    // Generate mock transaction ID for refund
    const mockTransactionId = `txn_${order._id}_${Date.now()}`;
    const refundResult = await paymentService.refundPayment(
      mockTransactionId,
      order.totalAmount
    );

    if (refundResult.status === 'completed') {
      order.paymentStatus = 'refunded';
      order.refundRequest = {
        requested: true,
        status: 'approved',
        amount: order.totalAmount
      };
      await order.save();
    }
  }

  async notifyOrderStatusChange(order, userId) {
    const statusMessages = {
      'confirmed': 'Your order has been confirmed!',
      'processing': 'Your order is being processed.',
      'shipped': 'Your order has been shipped!',
      'delivered': 'Your order has been delivered!',
      'cancelled': 'Your order has been cancelled.'
    };

    const notification = new Notification({
      user: order.user._id,
      type: 'order_update',
      title: `Order ${order.orderStatus}`,
      message: statusMessages[order.orderStatus] || 'Order status updated',
      relatedEntity: order._id,
      relatedEntityType: 'Order'
    });
    await notification.save();
  }

  async updateOrderAnalytics(status, order) {
    // Mock analytics update
    logger.debug('Order analytics updated', { orderId: order._id, status });
  }

  async getUserOrders(userId, filters) {
    try {
      const query = { user: userId };
      
      if (filters.status) {
        query.orderStatus = filters.status;
      }

      const { page, limit } = ValidationService.validatePagination(filters.page, filters.limit);
      const skip = (page - 1) * limit;

      const orders = await Order.find(query)
        .populate('items.product', 'title images price')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      return orders;
    } catch (error) {
      logger.error('Error fetching user orders', { error: error.message });
      throw error;
    }
  }

  async getOrderById(orderId, userId) {
    try {
      const order = await Order.findById(orderId)
        .populate('items.product', 'title images price')
        .populate('user', 'username email');

      if (!order) {
        throw new Error('Order not found');
      }

      // Verify ownership
      if (order.user._id.toString() !== userId) {
        throw new Error('Unauthorized to view this order');
      }

      return order;
    } catch (error) {
      logger.error('Error fetching order', { error: error.message });
      throw error;
    }
  }
}

module.exports = new OrderService();

