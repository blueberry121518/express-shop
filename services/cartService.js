const Cart = require('../models/Cart');
const Product = require('../models/Product');
const User = require('../models/User');
const Notification = require('../models/Notification');
const cache = require('../utils/cache');
const logger = require('../utils/logger');
const { ValidationService } = require('../utils/validation');

class CartService {
  async addItemToCart(userId, productId, quantity, variation) {
    try {
      logger.info('Adding item to cart', { userId, productId, quantity });

      // Validate user
      const user = await this.validateUser(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Validate product
      const product = await this.validateProduct(productId);
      if (!product || product.status !== 'active') {
        throw new Error('Product not available');
      }

      // Validate stock
      await this.validateProductStock(product, quantity, variation);

      // Get or create cart
      let cart = await this.getOrCreateCart(userId);

      // Check if item already in cart
      const existingItemIndex = this.findExistingCartItem(cart, productId, variation);

      if (existingItemIndex !== -1) {
        // Update quantity
        cart.items[existingItemIndex].quantity += quantity;
        cart.items[existingItemIndex].addedAt = new Date();
      } else {
        // Add new item
        cart.items.push({
          product: productId,
          quantity,
          variation: variation || undefined,
          addedAt: new Date()
        });
      }

      cart.lastUpdated = new Date();
      const savedCart = await cart.save();

      // Check for price drops
      await this.checkAndNotifyPriceDrop(userId, productId, product.price);

      // Check for restock notifications
      await this.checkRestockNotification(userId, productId, product.stock);

      // Invalidate cache
      await cache.delete(`cart:${userId}`);

      logger.info('Item added to cart successfully', { userId, productId });
      return savedCart;
    } catch (error) {
      logger.error('Error adding item to cart', { error: error.message });
      throw error;
    }
  }

  async validateUser(userId) {
    ValidationService.validateMongoId(userId);
    return await User.findById(userId);
  }

  async validateProduct(productId) {
    ValidationService.validateMongoId(productId);
    return await Product.findById(productId);
  }

  async validateProductStock(product, quantity, variation) {
    if (product.stock < quantity) {
      throw new Error('Insufficient stock');
    }

    // Check variation stock if applicable
    if (variation && variation.name && variation.option) {
      const variationObj = product.variations.find(v => v.name === variation.name);
      if (variationObj) {
        const option = variationObj.options.find(o => o.name === variation.option);
        if (option) {
          if (option.stock < quantity) {
            throw new Error('Insufficient stock for selected variation');
          }
        }
      }
    }
  }

  async getOrCreateCart(userId) {
    let cart = await Cart.findOne({ user: userId });
    
    if (!cart) {
      cart = new Cart({
        user: userId,
        items: []
      });
    }

    return cart;
  }

  findExistingCartItem(cart, productId, variation) {
    return cart.items.findIndex(item => {
      const sameProduct = item.product.toString() === productId.toString();
      const sameVariation = this.compareVariations(item.variation, variation);
      return sameProduct && sameVariation;
    });
  }

  compareVariations(var1, var2) {
    if (!var1 && !var2) return true;
    if (!var1 || !var2) return false;
    return var1.name === var2.name && var1.option === var2.option;
  }

  async checkAndNotifyPriceDrop(userId, productId, currentPrice) {
    const cacheKey = `price:${userId}:${productId}`;
    const previousPrice = await cache.get(cacheKey);
    
    if (previousPrice && previousPrice > currentPrice) {
      const dropPercentage = ((previousPrice - currentPrice) / previousPrice * 100).toFixed(0);
      
      const notification = new Notification({
        user: userId,
        type: 'price_drop',
        title: 'Price Drop Alert',
        message: `Price dropped by ${dropPercentage}% on a product in your cart!`,
        relatedEntity: productId,
        relatedEntityType: 'Product',
        priority: 'medium'
      });
      await notification.save();
    }
    
    await cache.set(cacheKey, currentPrice, 86400); // Cache for 24 hours
  }

  async checkRestockNotification(userId, productId, stock) {
    // Check if user was previously notified about out of stock
    const wasOutOfStock = await cache.get(`out_of_stock:${userId}:${productId}`);
    
    if (wasOutOfStock && stock > 0) {
      const notification = new Notification({
        user: userId,
        type: 'restock',
        title: 'Product Restocked',
        message: 'A product you wanted is back in stock!',
        relatedEntity: productId,
        relatedEntityType: 'Product',
        priority: 'high'
      });
      await notification.save();
      
      await cache.delete(`out_of_stock:${userId}:${productId}`);
    }
  }

  async removeItemFromCart(userId, productId, variation) {
    try {
      const cart = await Cart.findOne({ user: userId });
      if (!cart) {
        throw new Error('Cart not found');
      }

      const itemIndex = this.findExistingCartItem(cart, productId, variation);
      if (itemIndex === -1) {
        throw new Error('Item not found in cart');
      }

      cart.items.splice(itemIndex, 1);
      cart.lastUpdated = new Date();
      const savedCart = await cart.save();

      // Invalidate cache
      await cache.delete(`cart:${userId}`);

      return savedCart;
    } catch (error) {
      logger.error('Error removing item from cart', { error: error.message });
      throw error;
    }
  }

  async updateCartItemQuantity(userId, productId, quantity, variation) {
    try {
      const cart = await Cart.findOne({ user: userId }).populate('items.product');
      if (!cart) {
        throw new Error('Cart not found');
      }

      const itemIndex = this.findExistingCartItem(cart, productId, variation);
      if (itemIndex === -1) {
        throw new Error('Item not found in cart');
      }

      if (quantity <= 0) {
        return await this.removeItemFromCart(userId, productId, variation);
      }

      // Validate stock
      const item = cart.items[itemIndex];
      const product = await Product.findById(item.product._id);
      await this.validateProductStock(product, quantity, variation);

      cart.items[itemIndex].quantity = quantity;
      cart.lastUpdated = new Date();
      const savedCart = await cart.save();

      // Invalidate cache
      await cache.delete(`cart:${userId}`);

      return savedCart;
    } catch (error) {
      logger.error('Error updating cart item quantity', { error: error.message });
      throw error;
    }
  }

  async getCartWithTotals(userId) {
    try {
      // Check cache
      const cacheKey = `cart:${userId}`;
      const cached = await cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const cart = await Cart.findOne({ user: userId }).populate('items.product');
      if (!cart) {
        throw new Error('Cart not found');
      }

      // Calculate totals
      const calculations = await this.calculateCartTotals(cart);
      
      const result = {
        items: cart.items,
        totals: calculations,
        itemCount: cart.items.length
      };

      // Cache result
      await cache.set(cacheKey, result, 300);

      return result;
    } catch (error) {
      logger.error('Error getting cart with totals', { error: error.message });
      throw error;
    }
  }

  async calculateCartTotals(cart) {
    let subtotal = 0;
    let itemDetails = [];

    for (const item of cart.items) {
      const product = item.product;
      let price = product.price;

      // Calculate variation price
      if (item.variation && item.variation.name && item.variation.option) {
        const variation = product.variations.find(v => v.name === item.variation.name);
        if (variation) {
          const option = variation.options.find(o => o.name === item.variation.option);
          if (option) {
            price = option.price;
          }
        }
      }

      const itemTotal = price * item.quantity;
      subtotal += itemTotal;

      itemDetails.push({
        item,
        price,
        total: itemTotal
      });
    }

    // Apply promo code if available
    let discount = 0;
    if (cart.promoCode && cart.promoCode.code) {
      discount = this.calculatePromoDiscount(subtotal, cart.promoCode);
    }

    const shipping = subtotal >= 50 ? 0 : 10; // Free shipping over $50
    const tax = (subtotal - discount) * 0.08;
    const total = subtotal - discount + shipping + tax;

    return {
      subtotal: parseFloat(subtotal.toFixed(2)),
      discount: parseFloat(discount.toFixed(2)),
      shipping: parseFloat(shipping.toFixed(2)),
      tax: parseFloat(tax.toFixed(2)),
      total: parseFloat(total.toFixed(2)),
      itemDetails
    };
  }

  calculatePromoDiscount(subtotal, promoCode) {
    if (promoCode.discountType === 'percentage') {
      return subtotal * (promoCode.discount / 100);
    } else {
      return promoCode.discount;
    }
  }

  async applyPromoCode(userId, code) {
    try {
      const cart = await Cart.findOne({ user: userId });
      if (!cart) {
        throw new Error('Cart not found');
      }

      // Validate promo code
      const promo = await this.validatePromoCode(code);
      if (!promo) {
        throw new Error('Invalid promo code');
      }

      // Apply promo
      cart.promoCode = {
        code: promo.code,
        discount: promo.discount,
        discountType: promo.discountType
      };

      await cart.save();

      // Invalidate cache
      await cache.delete(`cart:${userId}`);

      return cart;
    } catch (error) {
      logger.error('Error applying promo code', { error: error.message });
      throw error;
    }
  }

  async validatePromoCode(code) {
    // Mock promo code validation
    const validCodes = {
      'SAVE10': { discount: 10, discountType: 'percentage' },
      'SAVE20': { discount: 20, discountType: 'percentage' },
      'FLAT10': { discount: 10, discountType: 'fixed' },
      'WELCOME15': { discount: 15, discountType: 'percentage' }
    };

    return validCodes[code] || null;
  }

  async clearCart(userId) {
    try {
      const cart = await Cart.findOne({ user: userId });
      if (!cart) {
        throw new Error('Cart not found');
      }

      cart.items = [];
      cart.promoCode = null;
      cart.lastUpdated = new Date();
      await cart.save();

      // Invalidate cache
      await cache.delete(`cart:${userId}`);

      return cart;
    } catch (error) {
      logger.error('Error clearing cart', { error: error.message });
      throw error;
    }
  }

  async syncCartWithInventory(userId) {
    try {
      const cart = await Cart.findOne({ user: userId }).populate('items.product');
      if (!cart) {
        throw new Error('Cart not found');
      }

      const removedItems = [];
      const updatedItems = [];

      for (let i = cart.items.length - 1; i >= 0; i--) {
        const item = cart.items[i];
        const product = item.product;

        // Check if product still exists and is active
        if (!product || product.status !== 'active') {
          cart.items.splice(i, 1);
          removedItems.push(item);
          continue;
        }

        // Check stock availability
        if (product.stock < item.quantity) {
          if (product.stock === 0) {
            cart.items.splice(i, 1);
            removedItems.push(item);
          } else {
            item.quantity = product.stock;
            updatedItems.push(item);
          }
        }
      }

      cart.lastUpdated = new Date();
      await cart.save();

      // Invalidate cache
      await cache.delete(`cart:${userId}`);

      // Notify user of changes
      if (removedItems.length > 0 || updatedItems.length > 0) {
        await this.notifyCartChanges(userId, removedItems, updatedItems);
      }

      return {
        cart,
        removedItems,
        updatedItems
      };
    } catch (error) {
      logger.error('Error syncing cart with inventory', { error: error.message });
      throw error;
    }
  }

  async notifyCartChanges(userId, removedItems, updatedItems) {
    const messages = [];

    if (removedItems.length > 0) {
      messages.push(`${removedItems.length} item(s) removed from cart due to unavailability`);
    }
    if (updatedItems.length > 0) {
      messages.push(`${updatedItems.length} item(s) quantity updated due to stock`);
    }

    const notification = new Notification({
      user: userId,
      type: 'system',
      title: 'Cart Updated',
      message: messages.join(' and '),
      priority: 'medium'
    });
    await notification.save();
  }
}

module.exports = new CartService();

