# Express-Shop: TikTok-Style Shopping Platform API

A complex Express.js backend server simulating a social shopping platform similar to TikTok Shop with deep nested business logic.

## Features

- **Complex Business Logic**: 3-4 levels deep function calls with intricate workflows
- **6+ Main Endpoints**: Authentication, Products, Orders, Reviews, Cart, and Feed
- **Middleware Layer**: Authentication, validation, rate limiting, and error handling
- **Service Layer**: Business logic separated from controllers
- **Database Models**: Users, Products, Orders, Reviews, Cart, and Notifications
- **Caching**: Redis-based caching for performance
- **Payment Processing**: Mock payment service with fraud detection
- **Comprehensive Logging**: Request logging and error tracking

## Project Structure

```
express-shop/
├── models/           # Mongoose schemas
├── controllers/      # Request handlers
├── services/         # Business logic (3-4 levels deep)
├── routes/           # API route definitions
├── middleware/       # Auth, validation, rate limiting, errors
├── utils/            # Utilities (validation, cache, payment, logger)
├── logs/             # Application logs
├── server.js         # Entry point
└── package.json      # Dependencies
```

## API Endpoints

### Authentication (`/api/auth`)
- `POST /register` - User registration
- `POST /login` - User login
- `POST /refresh` - Refresh access token
- `POST /logout` - User logout
- `GET /profile` - Get user profile
- `PUT /profile` - Update user profile
- `POST /change-password` - Change password

### Products (`/api/products`)
- `POST /` - Create product (seller)
- `GET /feed` - Get product feed
- `GET /:id` - Get product by ID
- `PUT /stock` - Update product stock

### Orders (`/api/orders`)
- `POST /` - Create order from cart
- `GET /` - Get user orders
- `GET /:id` - Get order by ID
- `PUT /:id/status` - Update order status
- `POST /:id/cancel` - Cancel order

### Reviews (`/api/reviews`)
- `POST /` - Create product review
- `GET /product/:productId` - Get product reviews
- `POST /:id/helpful` - Mark review as helpful
- `POST /:id/report` - Report a review

### Cart (`/api/cart`)
- `POST /items` - Add item to cart
- `DELETE /items` - Remove item from cart
- `PUT /items/quantity` - Update item quantity
- `GET /` - Get cart with totals
- `POST /promo` - Apply promo code
- `DELETE /` - Clear cart
- `POST /sync` - Sync cart with inventory

### Feed (`/api/feed`)
- `GET /personalized` - Get personalized product feed

## Installation

1. **Clone and navigate to the project:**
```bash
cd express-shop
```

2. **Install dependencies:**
```bash
npm install
```

3. **Set up environment variables:**
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Start MongoDB (if not running):**
```bash
mongod
```

5. **Start Redis (optional, for caching):**
```bash
redis-server
```

6. **Start the server:**
```bash
npm start
# or for development with auto-reload
npm run dev
```

## Environment Variables

- `PORT` - Server port (default: 3000)
- `MONGODB_URI` - MongoDB connection string
- `REDIS_URL` - Redis connection string
- `JWT_SECRET` - JWT secret key
- `JWT_EXPIRY` - JWT expiration time
- `NODE_ENV` - Environment (development/production)
- `PAYMENT_API_KEY` - Payment API key
- `PAYMENT_API_URL` - Payment API URL
- `PAYMENT_WEBHOOK_SECRET` - Webhook secret

## Complex Logic Examples

### Order Creation Flow (4 levels deep)
1. `createOrderFromCart()` - Entry point
2. `getAndValidateCart()` - Fetch and validate cart
3. `processCartItems()` - Process each item
4. `validateProductStock()` - Check availability
5. `calculateOrderTotals()` - Calculate pricing
6. `applyPromoCode()` - Apply discounts
7. `processOrderPayment()` - Handle payment
8. `performFraudAnalysis()` - Security checks
9. `createOrderDocument()` - Persist order
10. `updateProductsAfterOrder()` - Update inventory
11. `createOrderNotifications()` - Notify users

### Product Feed Algorithm (4 levels deep)
1. `getProductFeed()` - Entry point
2. `getUserPreferences()` - Get user data
3. `analyzeUserCategories()` - Analyze history
4. `buildFeedQuery()` - Build query
5. `rankProducts()` - Rank products
6. `calculateProductScore()` - Score calculation
7. `calculateEngagementScore()` - Engagement metrics
8. `calculateRelevanceScore()` - Relevance metrics
9. `calculateRecencyScore()` - Time-based scoring

### Review Creation Flow (4 levels deep)
1. `createReview()` - Entry point
2. `validateUser()` - User validation
3. `checkPurchaseEligibility()` - Check purchase
4. `checkExistingReview()` - Check duplicates
5. `updateProductRatings()` - Update ratings
6. `notifySellerOfReview()` - Notify seller
7. `analyzeReviewQuality()` - Quality analysis
8. `analyzeReviewLength()` - Length check
9. `analyzeKeywords()` - Keyword analysis
10. `analyzeSentiment()` - Sentiment analysis
11. `detectSpamReview()` - Spam detection
12. `flagReviewForModeration()` - Flag if spam

## Technologies Used

- **Express.js** - Web framework
- **Mongoose** - MongoDB ODM
- **JWT** - Authentication
- **Bcrypt** - Password hashing
- **Redis** - Caching
- **Validator** - Input validation
- **Axios** - HTTP client
- **Morgan** - Request logging

## Development

The server includes:
- Comprehensive error handling
- Request validation
- Rate limiting
- Authentication middleware
- Optional authentication for public endpoints
- Complex business logic flows
- Caching strategies
- Notification system
- Payment processing simulation

## License

ISC

