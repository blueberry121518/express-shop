const Product = require('../models/Product');
const User = require('../models/User');
const Review = require('../models/Review');
const Notification = require('../models/Notification');
const cache = require('../utils/cache');
const logger = require('../utils/logger');
const { ValidationService } = require('../utils/validation');

class ProductService {
  async createProduct(productData, sellerId) {
    try {
      logger.info('Creating product', { sellerId, title: productData.title });

      // Validate seller
      const seller = await this.validateSeller(sellerId);
      if (!seller) {
        throw new Error('Invalid seller');
      }

      // Validate and process product data
      const validatedData = await this.validateProductData(productData);
      
      // Check seller's product limit
      const canCreate = await this.checkSellerProductLimit(sellerId);
      if (!canCreate) {
        throw new Error('Seller has reached product limit');
      }

      // Create product
      const product = new Product({
        ...validatedData,
        seller: sellerId
      });

      const savedProduct = await product.save();

      // Update seller stats
      await this.updateSellerProductCount(sellerId);

      // Invalidate cache
      await cache.deletePattern('products:*');
      await cache.deletePattern('feed:*');

      // Notify followers
      await this.notifyProductFollowers(sellerId, savedProduct._id);

      logger.info('Product created successfully', { productId: savedProduct._id });
      return savedProduct;
    } catch (error) {
      logger.error('Error creating product', { error: error.message });
      throw error;
    }
  }

  async validateSeller(sellerId) {
    const seller = await User.findById(sellerId);
    if (!seller) {
      return null;
    }
    if (seller.accountStatus !== 'active') {
      throw new Error('Seller account is not active');
    }
    return seller;
  }

  async validateProductData(productData) {
    const { title, description, price, stock, category, images } = productData;
    
    if (!title || title.length < 3) {
      throw new Error('Product title must be at least 3 characters');
    }
    if (!description || description.length < 10) {
      throw new Error('Product description must be at least 10 characters');
    }
    
    ValidationService.validatePrice(price);
    ValidationService.validateStock(stock);
    
    if (!images || images.length === 0) {
      throw new Error('At least one image is required');
    }

    return {
      title: ValidationService.sanitizeInput(title),
      description: ValidationService.sanitizeInput(description),
      price,
      stock,
      category,
      images
    };
  }

  async checkSellerProductLimit(sellerId) {
    const seller = await User.findById(sellerId);
    const productCount = await Product.countDocuments({ seller: sellerId, status: 'active' });
    
    // Free accounts: 50 products, Premium: unlimited
    const limit = seller.subscription === 'premium' ? Infinity : 50;
    return productCount < limit;
  }

  async updateSellerProductCount(sellerId) {
    await User.findByIdAndUpdate(sellerId, {
      $inc: { 'sellerStats.productCount': 1 }
    });
  }

  async notifyProductFollowers(sellerId, productId) {
    const seller = await User.findById(sellerId).populate('followers');
    if (!seller || !seller.followers) return;

    const followers = seller.followers.slice(0, 100); // Limit notifications
    
    for (const follower of followers) {
      const notification = new Notification({
        user: follower._id,
        type: 'new_product',
        title: 'New Product from ' + seller.username,
        message: `${seller.username} just added a new product!`,
        relatedEntity: productId,
        relatedEntityType: 'Product'
      });
      await notification.save();
    }
  }

  async getProductFeed(userId, filters) {
    try {
      logger.info('Fetching product feed', { userId, filters });

      // Build cache key
      const cacheKey = cache.generateKey('feed', { userId, filters });
      
      // Check cache
      const cached = await cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      // Get user preferences
      const userPreferences = await this.getUserPreferences(userId);
      
      // Build feed query
      const feed = await this.buildFeedQuery(userId, filters, userPreferences);
      
      // Apply ranking algorithm
      const rankedFeed = await this.rankProducts(userId, feed);
      
      // Cache result
      await cache.set(cacheKey, rankedFeed, 300); // 5 min cache

      return rankedFeed;
    } catch (error) {
      logger.error('Error fetching feed', { error: error.message });
      throw error;
    }
  }

  async getUserPreferences(userId) {
    const user = await User.findById(userId);
    if (!user) {
      return { categories: [], following: [] };
    }

    // Analyze user's shopping history
    const categories = await this.analyzeUserCategories(userId);
    const following = user.following || [];

    return { categories, following };
  }

  async analyzeUserCategories(userId) {
    const user = await User.findById(userId);
    if (!user || !user.shoppingHistory || user.shoppingHistory.length === 0) {
      return [];
    }

    const products = await Product.find({ _id: { $in: user.shoppingHistory } });
    const categoryCounts = {};

    products.forEach(product => {
      categoryCounts[product.category] = (categoryCounts[product.category] || 0) + 1;
    });

    // Return top 3 categories
    return Object.entries(categoryCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([category]) => category);
  }

  async buildFeedQuery(userId, filters, preferences) {
    const query = { status: 'active' };

    // Apply category filter
    if (filters.category) {
      query.category = filters.category;
    } else if (preferences.categories.length > 0) {
      query.category = { $in: preferences.categories };
    }

    // Apply price range
    if (filters.minPrice || filters.maxPrice) {
      query.price = {};
      if (filters.minPrice) query.price.$gte = filters.minPrice;
      if (filters.maxPrice) query.price.$lte = filters.maxPrice;
    }

    // Boost products from followed sellers
    let products = await Product.find(query)
      .populate('seller', 'username profilePicture sellerRating')
      .sort({ createdAt: -1 })
      .limit(100);

    // Separate followed and non-followed
    const followingIds = preferences.following.map(f => f.toString());
    const followedProducts = products.filter(p => 
      followingIds.includes(p.seller._id.toString())
    );
    const otherProducts = products.filter(p => 
      !followingIds.includes(p.seller._id.toString())
    );

    return { followedProducts, otherProducts };
  }

  async rankProducts(userId, feed) {
    const { followedProducts, otherProducts } = feed;
    
    // Rank followed products
    const rankedFollowed = await this.calculateProductScore(userId, followedProducts, true);
    
    // Rank other products
    const rankedOther = await this.calculateProductScore(userId, otherProducts, false);
    
    // Combine and return top 50
    const combined = [...rankedFollowed, ...rankedOther];
    return combined.slice(0, 50);
  }

  async calculateProductScore(userId, products, isFollowed) {
    const scores = await Promise.all(
      products.map(async (product) => {
        const engagementScore = await this.calculateEngagementScore(product);
        const relevanceScore = await this.calculateRelevanceScore(userId, product);
        const followBonus = isFollowed ? 1.5 : 1;
        
        const finalScore = (engagementScore * 0.4 + relevanceScore * 0.6) * followBonus;
        
        return { product, score: finalScore };
      })
    );

    return scores
      .sort((a, b) => b.score - a.score)
      .map(item => item.product);
  }

  async calculateEngagementScore(product) {
    const viewWeight = 0.1;
    const likeWeight = 0.3;
    const shareWeight = 0.4;
    const salesWeight = 0.2;

    const views = product.views || 0;
    const likes = product.likes || 0;
    const shares = product.shares || 0;
    const sales = product.sales || 0;

    // Normalize values
    const normalizedViews = Math.min(views / 1000, 1);
    const normalizedLikes = Math.min(likes / 100, 1);
    const normalizedShares = Math.min(shares / 50, 1);
    const normalizedSales = Math.min(sales / 10, 1);

    return (
      normalizedViews * viewWeight +
      normalizedLikes * likeWeight +
      normalizedShares * shareWeight +
      normalizedSales * salesWeight
    );
  }

  async calculateRelevanceScore(userId, product) {
    // This is simplified - in reality would use ML models
    const ratingScore = (product.ratings.average || 0) / 5;
    const recencyScore = this.calculateRecencyScore(product.createdAt);
    
    return (ratingScore * 0.6 + recencyScore * 0.4);
  }

  calculateRecencyScore(createdAt) {
    const hoursSinceCreated = (Date.now() - createdAt) / (1000 * 60 * 60);
    return Math.max(0, 1 - hoursSinceCreated / 168); // Decay over 7 days
  }

  async updateProductStock(productId, quantity) {
    const product = await Product.findById(productId);
    if (!product) {
      throw new Error('Product not found');
    }

    if (product.stock < quantity) {
      throw new Error('Insufficient stock');
    }

    product.stock -= quantity;
    product.sales += quantity;

    // Check if sold out
    if (product.stock === 0) {
      product.status = 'sold_out';
    }

    await product.save();

    // Notify if low stock
    if (product.stock <= 5 && product.stock > 0) {
      await this.notifyLowStock(product);
    }

    // Invalidate cache
    await cache.deletePattern(`products:${productId}*`);
    await cache.deletePattern('feed:*');

    return product;
  }

  async notifyLowStock(product) {
    // Notify seller and interested users
    const interestedUsers = await this.findInterestedUsers(product._id);
    
    for (const userId of interestedUsers) {
      const notification = new Notification({
        user: userId,
        type: 'restock',
        title: 'Product Running Low',
        message: `${product.title} is running low on stock!`,
        relatedEntity: product._id,
        relatedEntityType: 'Product',
        priority: 'high'
      });
      await notification.save();
    }
  }

  async findInterestedUsers(productId) {
    // Find users who viewed, liked, or added to cart but didn't purchase
    // Simplified for mock
    return [];
  }

  async getProductById(productId) {
    try {
      const cacheKey = `product:${productId}`;
      
      // Check cache
      const cached = await cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const product = await Product.findById(productId)
        .populate('seller', 'username profilePicture sellerRating totalSales');

      if (!product) {
        throw new Error('Product not found');
      }

      // Cache result
      await cache.set(cacheKey, product, 300);

      return product;
    } catch (error) {
      logger.error('Error fetching product', { error: error.message });
      throw error;
    }
  }
}

module.exports = new ProductService();

