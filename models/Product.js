const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    maxlength: 100
  },
  description: {
    type: String,
    required: true,
    maxlength: 1000
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'USD'
  },
  images: [{
    type: String,
    required: true
  }],
  video: {
    type: String,
    default: ''
  },
  category: {
    type: String,
    required: true,
    enum: ['Electronics', 'Fashion', 'Home', 'Beauty', 'Sports', 'Books', 'Food', 'Other']
  },
  tags: [{
    type: String
  }],
  stock: {
    type: Number,
    required: true,
    min: 0
  },
  variations: [{
    name: String,
    options: [{
      name: String,
      price: Number,
      stock: Number
    }]
  }],
  ratings: {
    average: { type: Number, default: 0, min: 0, max: 5 },
    count: { type: Number, default: 0 }
  },
  views: {
    type: Number,
    default: 0
  },
  likes: {
    type: Number,
    default: 0
  },
  shares: {
    type: Number,
    default: 0
  },
  sales: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['active', 'sold_out', 'draft', 'archived'],
    default: 'active'
  },
  featuredUntil: {
    type: Date,
    default: null
  },
  promoted: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

productSchema.index({ title: 'text', description: 'text', tags: 'text' });
productSchema.index({ seller: 1, createdAt: -1 });
productSchema.index({ category: 1, 'ratings.average': -1 });

module.exports = mongoose.model('Product', productSchema);

