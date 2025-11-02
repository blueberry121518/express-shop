const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  items: [{
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    variation: {
      name: String,
      option: String
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  promoCode: {
    code: String,
    discount: Number,
    discountType: {
      type: String,
      enum: ['percentage', 'fixed']
    }
  },
  shipping: {
    method: { type: String, default: 'standard' },
    cost: { type: Number, default: 0 }
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

cartSchema.index({ user: 1 });

module.exports = mongoose.model('Cart', cartSchema);

