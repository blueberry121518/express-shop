# API Documentation

Complete API reference for the Express-Shop TikTok-style shopping platform.

## Base URL
```
http://localhost:3000/api
```

## Authentication

Most endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

---

## Authentication Endpoints

### Register User
```http
POST /api/auth/register
```

**Request Body:**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "SecurePass123!",
  "bio": "I love shopping!"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "...",
      "username": "johndoe",
      "email": "john@example.com"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIs...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
    }
  }
}
```

### Login
```http
POST /api/auth/login
```

**Request Body:**
```json
{
  "emailOrUsername": "john@example.com",
  "password": "SecurePass123!"
}
```

### Get Profile
```http
GET /api/auth/profile
```
**Requires:** Authentication

---

## Product Endpoints

### Create Product
```http
POST /api/products
```
**Requires:** Authentication + Seller

**Request Body:**
```json
{
  "title": "Wireless Headphones",
  "description": "Premium noise-cancelling wireless headphones",
  "price": 199.99,
  "stock": 50,
  "category": "Electronics",
  "images": ["https://example.com/image1.jpg"],
  "tags": ["audio", "wireless", "premium"]
}
```

### Get Product Feed
```http
GET /api/products/feed
GET /api/products/feed?category=Electronics&minPrice=50&maxPrice=300
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "title": "Wireless Headphones",
      "price": 199.99,
      "images": ["..."],
      "ratings": { "average": 4.5, "count": 120 },
      "seller": { "username": "techseller", "sellerRating": 4.8 }
    }
  ],
  "count": 50
}
```

### Get Product by ID
```http
GET /api/products/:id
```

---

## Order Endpoints

### Create Order from Cart
```http
POST /api/orders
```
**Requires:** Authentication

**Request Body:**
```json
{
  "shippingAddress": {
    "street": "123 Main St",
    "city": "New York",
    "state": "NY",
    "zipCode": "10001",
    "country": "USA",
    "phone": "555-1234"
  },
  "paymentMethod": "credit_card",
  "promoCode": "SAVE10"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Order created successfully",
  "data": {
    "_id": "...",
    "items": [...],
    "totalAmount": 189.99,
    "orderStatus": "pending",
    "paymentStatus": "completed"
  }
}
```

### Get User Orders
```http
GET /api/orders?page=1&limit=20&status=delivered
```
**Requires:** Authentication

### Cancel Order
```http
POST /api/orders/:id/cancel
```
**Requires:** Authentication

**Request Body:**
```json
{
  "reason": "Changed my mind"
}
```

---

## Review Endpoints

### Create Review
```http
POST /api/reviews
```
**Requires:** Authentication

**Request Body:**
```json
{
  "productId": "...",
  "orderId": "...",
  "rating": 5,
  "title": "Excellent quality!",
  "comment": "These headphones exceeded my expectations...",
  "images": ["https://example.com/review1.jpg"]
}
```

### Get Product Reviews
```http
GET /api/reviews/product/:productId?rating=5&verifiedOnly=true&sortBy=helpful
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "rating": 5,
      "title": "Excellent quality!",
      "comment": "...",
      "verifiedPurchase": true,
      "helpful": { "count": 42 },
      "user": { "username": "johndoe" }
    }
  ],
  "count": 20
}
```

### Mark Review as Helpful
```http
POST /api/reviews/:id/helpful
```
**Requires:** Authentication

### Report Review
```http
POST /api/reviews/:id/report
```
**Requires:** Authentication

**Request Body:**
```json
{
  "reason": "Inappropriate content"
}
```

---

## Cart Endpoints

### Add Item to Cart
```http
POST /api/cart/items
```
**Requires:** Authentication

**Request Body:**
```json
{
  "productId": "...",
  "quantity": 2,
  "variation": {
    "name": "Color",
    "option": "Black"
  }
}
```

### Get Cart
```http
GET /api/cart
```
**Requires:** Authentication

**Response:**
```json
{
  "success": true,
  "data": {
    "items": [...],
    "totals": {
      "subtotal": 299.98,
      "discount": 30.00,
      "shipping": 0,
      "tax": 21.60,
      "total": 291.58
    },
    "itemCount": 2
  }
}
```

### Update Item Quantity
```http
PUT /api/cart/items/quantity
```
**Requires:** Authentication

**Request Body:**
```json
{
  "productId": "...",
  "quantity": 3,
  "variation": { "name": "Color", "option": "Black" }
}
```

### Remove Item
```http
DELETE /api/cart/items
```
**Requires:** Authentication

**Request Body:**
```json
{
  "productId": "...",
  "variation": { "name": "Color", "option": "Black" }
}
```

### Apply Promo Code
```http
POST /api/cart/promo
```
**Requires:** Authentication

**Request Body:**
```json
{
  "code": "SAVE10"
}
```

Valid promo codes:
- `SAVE10` - 10% off
- `SAVE20` - 20% off
- `FLAT10` - $10 off
- `WELCOME15` - 15% off

### Clear Cart
```http
DELETE /api/cart
```
**Requires:** Authentication

### Sync Cart with Inventory
```http
POST /api/cart/sync
```
**Requires:** Authentication

Automatically updates cart based on current stock availability.

---

## Feed Endpoints

### Get Personalized Feed
```http
GET /api/feed/personalized?category=Electronics&minPrice=50
```

**Algorithm:**
- Analyzes user's shopping history
- Boosts products from followed sellers
- Ranks by engagement, relevance, and recency

---

## Error Responses

All endpoints return consistent error responses:

**400 Bad Request:**
```json
{
  "success": false,
  "message": "Validation error message"
}
```

**401 Unauthorized:**
```json
{
  "success": false,
  "message": "Invalid or expired token"
}
```

**404 Not Found:**
```json
{
  "success": false,
  "message": "Resource not found"
}
```

**429 Too Many Requests:**
```json
{
  "success": false,
  "message": "Too many requests. Please try again later.",
  "retryAfter": 60
}
```

**500 Internal Server Error:**
```json
{
  "success": false,
  "message": "Internal server error"
}
```

---

## Rate Limits

- **Auth endpoints:** 5 requests per minute
- **General endpoints:** 100 requests per minute
- **Create/Upload endpoints:** 10 requests per minute

---

## Complex Business Logic Examples

### Order Creation Flow
1. Validates user and cart
2. Processes each cart item
3. Validates stock availability
4. Calculates totals (including tax, shipping, discounts)
5. Applies promo code
6. Performs fraud analysis
7. Processes payment
8. Creates order in database
9. Updates product inventory
10. Clears cart
11. Sends notifications to user and sellers
12. Updates analytics

### Product Feed Algorithm
1. Fetches user preferences
2. Analyzes shopping history for categories
3. Builds query with filters
4. Fetches products from followed sellers
5. Ranks products by:
   - Engagement score (views, likes, shares, sales)
   - Relevance score (rating, recency)
   - Follow bonus (1.5x for followed sellers)
6. Returns top 50 personalized results
7. Caches result for 5 minutes

### Review Creation & Quality Check
1. Validates user and product
2. Checks purchase eligibility
3. Prevents duplicate reviews
4. Creates review document
5. Updates product average rating
6. Notifies seller
7. Awards loyalty points
8. Analyzes review quality:
   - Length analysis
   - Keyword sentiment
   - Overall sentiment
9. Boosts high-quality reviews
10. Detects and flags spam

---

## Testing the API

### Using cURL

**Register:**
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "Test123!@#"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "emailOrUsername": "test@example.com",
    "password": "Test123!@#"
  }'
```

**Get Feed (with auth):**
```bash
curl -X GET http://localhost:3000/api/products/feed \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Using Postman

Import the following environment variables:
- `base_url`: `http://localhost:3000/api`
- `token`: Your JWT access token

---

## Webhooks

The platform includes webhook support for:
- Payment confirmations
- Order status updates
- Low stock alerts
- Product approval

---

## Database Schema

### User
- username, email, password (hashed)
- profilePicture, bio
- followers[], following[]
- shoppingHistory[]
- preferences: { notifications, theme, currency }
- sellerRating, totalSales
- accountStatus

### Product
- seller (User ID)
- title, description, price, currency
- images[], video
- category, tags[]
- stock, variations[]
- ratings: { average, count }
- views, likes, shares, sales
- status, featuredUntil, promoted

### Order
- user (User ID)
- items: [{ product, quantity, price, variation }]
- totalAmount, currency
- shippingAddress: { street, city, state, zipCode, country, phone }
- paymentMethod, paymentStatus, orderStatus
- trackingNumber, estimatedDelivery, actualDelivery
- refundRequest: { requested, reason, amount, status }

### Review
- user (User ID), product (Product ID), order (Order ID)
- rating (1-5), title, comment, images[]
- verifiedPurchase
- helpful: { count, users[] }
- reported: { count, reasons[] }
- status

### Cart
- user (User ID)
- items: [{ product, quantity, variation, addedAt }]
- promoCode: { code, discount, discountType }
- shipping: { method, cost }

### Notification
- user (User ID)
- type: [order_update, new_product, price_drop, restock, review_added, following_activity, promotion, system]
- title, message
- relatedEntity, relatedEntityType
- read, priority
- metadata

