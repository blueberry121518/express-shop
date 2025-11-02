const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Notification = require('../models/Notification');
const cache = require('../utils/cache');
const logger = require('../utils/logger');
const { ValidationService } = require('../utils/validation');

class ReviewService {
  async createReview(reviewData, userId) {
    try {
      logger.info('Creating review', { userId, productId: reviewData.productId });

      // Validate user
      const user = await this.validateUser(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Validate product
      const product = await this.validateProduct(reviewData.productId);
      if (!product) {
        throw new Error('Product not found');
      }

      // Validate rating
      ValidationService.validateRating(reviewData.rating);

      // Check if user has purchased the product
      const hasPurchased = await this.checkPurchaseEligibility(userId, reviewData.productId);
      if (!hasPurchased && reviewData.verifiedPurchase) {
        throw new Error('Cannot write verified review without purchase');
      }

      // Check if user already reviewed
      const existingReview = await this.checkExistingReview(userId, reviewData.productId);
      if (existingReview) {
        throw new Error('User has already reviewed this product');
      }

      // Create review
      const review = new Review({
        user: userId,
        product: reviewData.productId,
        order: reviewData.orderId || null,
        rating: reviewData.rating,
        title: ValidationService.sanitizeInput(reviewData.title || ''),
        comment: ValidationService.sanitizeInput(reviewData.comment || ''),
        images: reviewData.images || [],
        verifiedPurchase: hasPurchased
      });

      const savedReview = await review.save();

      // Update product ratings
      await this.updateProductRatings(reviewData.productId);

      // Notify seller
      await this.notifySellerOfReview(savedReview, product);

      // Award rewards points
      await this.awardReviewPoints(userId, savedReview._id);

      // Check for review quality
      await this.analyzeReviewQuality(savedReview);

      // Invalidate cache
      await cache.deletePattern(`product:${reviewData.productId}:*`);
      await cache.deletePattern('reviews:*');

      logger.info('Review created successfully', { reviewId: savedReview._id });
      return savedReview;
    } catch (error) {
      logger.error('Error creating review', { error: error.message });
      throw error;
    }
  }

  async validateUser(userId) {
    const user = await User.findById(userId);
    if (!user || user.accountStatus !== 'active') {
      return null;
    }
    return user;
  }

  async validateProduct(productId) {
    ValidationService.validateMongoId(productId);
    return await Product.findById(productId);
  }

  async checkPurchaseEligibility(userId, productId) {
    const orders = await Order.find({
      user: userId,
      'items.product': productId,
      orderStatus: { $in: ['delivered', 'shipped'] }
    });

    return orders.length > 0;
  }

  async checkExistingReview(userId, productId) {
    return await Review.findOne({
      user: userId,
      product: productId,
      status: 'active'
    });
  }

  async updateProductRatings(productId) {
    const reviews = await Review.find({
      product: productId,
      status: 'active'
    });

    const averageRating = reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0;

    await Product.findByIdAndUpdate(productId, {
      'ratings.average': parseFloat(averageRating.toFixed(2)),
      'ratings.count': reviews.length
    });
  }

  async notifySellerOfReview(review, product) {
    const sellerId = product.seller;
    
    const notification = new Notification({
      user: sellerId,
      type: 'review_added',
      title: 'New Review',
      message: `Your product ${product.title} received a ${review.rating}-star review`,
      relatedEntity: review.product,
      relatedEntityType: 'Product'
    });
    await notification.save();
  }

  async awardReviewPoints(userId, reviewId) {
    const user = await User.findById(userId);
    if (user) {
      // Award points for verified reviews
      // Would update user's loyalty points in real system
      logger.debug('Review points awarded', { userId, reviewId });
    }
  }

  async analyzeReviewQuality(review) {
    // Analyze review for quality metrics
    const factors = {
      length: this.analyzeReviewLength(review),
      keywords: this.analyzeKeywords(review),
      sentiment: this.analyzeSentiment(review),
      images: review.images.length > 0
    };

    // If high quality review, boost visibility
    if (this.isHighQualityReview(factors)) {
      await this.boostReviewVisibility(review);
    }

    // Check for potential spam
    if (this.detectSpamReview(review, factors)) {
      await this.flagReviewForModeration(review);
    }
  }

  analyzeReviewLength(review) {
    const length = review.comment.length;
    if (length < 20) return 'short';
    if (length < 100) return 'medium';
    return 'long';
  }

  analyzeKeywords(review) {
    const positiveKeywords = ['good', 'great', 'excellent', 'amazing', 'love', 'perfect', 'recommend'];
    const negativeKeywords = ['bad', 'worst', 'terrible', 'poor', 'awful', 'disappointed', 'waste'];
    
    const comment = review.comment.toLowerCase();
    let score = 0;

    positiveKeywords.forEach(keyword => {
      if (comment.includes(keyword)) score += 1;
    });
    negativeKeywords.forEach(keyword => {
      if (comment.includes(keyword)) score -= 1;
    });

    return { score, polarity: score >= 0 ? 'positive' : 'negative' };
  }

  analyzeSentiment(review) {
    // Mock sentiment analysis
    if (review.rating >= 4) return 'positive';
    if (review.rating >= 3) return 'neutral';
    return 'negative';
  }

  isHighQualityReview(factors) {
    return factors.length === 'long' && 
           factors.keywords.score > 0 && 
           factors.sentiment === 'positive' && 
           factors.images;
  }

  async boostReviewVisibility(review) {
    // Would implement actual visibility boosting in real system
    logger.debug('Review visibility boosted', { reviewId: review._id });
  }

  detectSpamReview(review, factors) {
    // Check for spam patterns
    const spamPatterns = [
      review.comment.length < 10,
      factors.keywords.score === 0,
      review.rating === 5 && factors.sentiment !== 'positive'
    ];

    return spamPatterns.filter(Boolean).length >= 2;
  }

  async flagReviewForModeration(review) {
    review.status = 'hidden';
    await review.save();
    logger.warn('Review flagged for moderation', { reviewId: review._id });
  }

  async markReviewAsHelpful(reviewId, userId) {
    try {
      const review = await Review.findById(reviewId);
      if (!review) {
        throw new Error('Review not found');
      }

      // Check if already marked
      if (review.helpful.users.includes(userId)) {
        throw new Error('Already marked as helpful');
      }

      // Add user to helpful list
      review.helpful.users.push(userId);
      review.helpful.count += 1;
      await review.save();

      // Notify reviewer
      await this.notifyReviewerHelpful(review, userId);

      return review;
    } catch (error) {
      logger.error('Error marking review helpful', { error: error.message });
      throw error;
    }
  }

  async notifyReviewerHelpful(review, userId) {
    const notification = new Notification({
      user: review.user,
      type: 'following_activity',
      title: 'Your Review Helped Someone',
      message: 'Someone found your review helpful!',
      relatedEntity: review._id,
      relatedEntityType: 'Review'
    });
    await notification.save();
  }

  async reportReview(reviewId, userId, reason) {
    try {
      const review = await Review.findById(reviewId);
      if (!review) {
        throw new Error('Review not found');
      }

      review.reported.count += 1;
      review.reported.reasons.push(reason);
      await review.save();

      // If multiple reports, flag for moderation
      if (review.reported.count >= 3) {
        await this.escalateReviewReport(review);
      }

      return { success: true, message: 'Review reported successfully' };
    } catch (error) {
      logger.error('Error reporting review', { error: error.message });
      throw error;
    }
  }

  async escalateReviewReport(review) {
    review.status = 'hidden';
    await review.save();
    logger.warn('Review escalated due to multiple reports', { reviewId: review._id });
  }

  async getProductReviews(productId, filters) {
    try {
      const cacheKey = cache.generateKey('product-reviews', { productId, filters });
      
      // Check cache
      const cached = await cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      // Build query
      const query = { product: productId, status: 'active' };
      
      // Apply filters
      if (filters.rating) {
        query.rating = filters.rating;
      }
      if (filters.verifiedOnly) {
        query.verifiedPurchase = true;
      }

      // Get reviews
      let reviews = await Review.find(query)
        .populate('user', 'username profilePicture')
        .sort({ createdAt: -1 });

      // Sort by helpfulness if requested
      if (filters.sortBy === 'helpful') {
        reviews.sort((a, b) => b.helpful.count - a.helpful.count);
      }

      // Paginate
      const { page, limit } = ValidationService.validatePagination(filters.page, filters.limit);
      const start = (page - 1) * limit;
      const end = start + limit;

      const paginatedReviews = reviews.slice(start, end);

      // Cache result
      await cache.set(cacheKey, paginatedReviews, 300);

      return paginatedReviews;
    } catch (error) {
      logger.error('Error fetching product reviews', { error: error.message });
      throw error;
    }
  }
}

module.exports = new ReviewService();

