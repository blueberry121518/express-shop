const cache = require('../utils/cache');

class RateLimitMiddleware {
  constructor() {
    this.limits = {
      'auth': { window: 60, max: 5 },
      'general': { window: 60, max: 100 },
      'create': { window: 60, max: 10 },
      'upload': { window: 60, max: 5 }
    };
  }

  createLimiter(type = 'general') {
    return async (req, res, next) => {
      try {
        const limit = this.limits[type] || this.limits.general;
        const identifier = this.getIdentifier(req);

        if (!identifier) {
          return res.status(400).json({
            success: false,
            message: 'Unable to identify rate limit source'
          });
        }

        const key = `rate_limit:${type}:${identifier}`;
        
        // Check current count
        let count = await cache.get(key) || 0;

        if (count >= limit.max) {
          return res.status(429).json({
            success: false,
            message: 'Too many requests. Please try again later.',
            retryAfter: limit.window
          });
        }

        // Increment count
        await cache.increment(key);
        
        // Set expiry on first request
        if (count === 0) {
          await cache.client.expire(key, limit.window);
        }

        next();
      } catch (error) {
        console.error('Rate limiter error:', error);
        // Allow request on error
        next();
      }
    };
  }

  getIdentifier(req) {
    // Try to get IP from various sources
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }

    const ip = req.socket.remoteAddress || req.ip;
    return ip || null;
  }
}

module.exports = new RateLimitMiddleware();

