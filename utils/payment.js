const axios = require('axios');

class PaymentError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PaymentError';
    this.statusCode = 400;
  }
}

class PaymentService {
  constructor() {
    this.apiKey = process.env.PAYMENT_API_KEY || 'mock_api_key';
    this.apiUrl = process.env.PAYMENT_API_URL || 'https://api.mockpayment.com';
    this.webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || 'mock_webhook_secret';
  }

  async processPayment(paymentDetails) {
    const { orderId, amount, currency, paymentMethod, metadata } = paymentDetails;
    
    try {
      // Validate payment details
      this.validatePaymentDetails(paymentDetails);
      
      // Check for duplicate payments
      const isDuplicate = await this.checkDuplicatePayment(orderId, amount);
      if (isDuplicate) {
        throw new PaymentError('Duplicate payment detected');
      }

      // Process based on payment method
      let result;
      switch (paymentMethod) {
        case 'credit_card':
        case 'debit_card':
          result = await this.processCardPayment(paymentDetails);
          break;
        case 'paypal':
          result = await this.processPayPalPayment(paymentDetails);
          break;
        case 'apple_pay':
        case 'google_pay':
          result = await this.processDigitalWalletPayment(paymentDetails);
          break;
        default:
          throw new PaymentError('Unsupported payment method');
      }

      // Verify payment
      const verified = await this.verifyPayment(result.transactionId);
      if (!verified) {
        throw new PaymentError('Payment verification failed');
      }

      return result;
    } catch (error) {
      console.error('Payment processing error:', error);
      throw error;
    }
  }

  validatePaymentDetails(paymentDetails) {
    const { amount, currency, paymentMethod } = paymentDetails;
    
    if (!amount || amount <= 0) {
      throw new PaymentError('Invalid payment amount');
    }
    if (!currency || typeof currency !== 'string') {
      throw new PaymentError('Invalid currency');
    }
    if (!paymentMethod) {
      throw new PaymentError('Payment method is required');
    }
    return true;
  }

  async checkDuplicatePayment(orderId, amount) {
    // Mock duplicate check - in real scenario, check database
    return false;
  }

  async processCardPayment(paymentDetails) {
    const { amount, currency, cardDetails } = paymentDetails;
    
    // Validate card
    this.validateCardDetails(cardDetails);
    
    // Check card balance (mock)
    const hasBalance = await this.checkCardBalance(cardDetails, amount);
    if (!hasBalance) {
      throw new PaymentError('Insufficient funds');
    }

    // Fraud check
    const fraudScore = await this.performFraudCheck(paymentDetails);
    if (fraudScore > 0.8) {
      throw new PaymentError('Transaction flagged for fraud');
    }

    // Process payment
    return {
      transactionId: this.generateTransactionId(),
      status: 'completed',
      amount,
      currency,
      method: 'card',
      processedAt: new Date()
    };
  }

  async processPayPalPayment(paymentDetails) {
    const { paypalEmail } = paymentDetails;
    
    if (!paypalEmail) {
      throw new PaymentError('PayPal email is required');
    }
    
    // Mock PayPal processing
    return {
      transactionId: this.generateTransactionId(),
      status: 'completed',
      amount: paymentDetails.amount,
      currency: paymentDetails.currency,
      method: 'paypal',
      processedAt: new Date()
    };
  }

  async processDigitalWalletPayment(paymentDetails) {
    // Mock digital wallet processing
    return {
      transactionId: this.generateTransactionId(),
      status: 'completed',
      amount: paymentDetails.amount,
      currency: paymentDetails.currency,
      method: paymentDetails.paymentMethod,
      processedAt: new Date()
    };
  }

  validateCardDetails(cardDetails) {
    // Mock validation - in real scenario, use proper Luhn algorithm
    return true;
  }

  async checkCardBalance(cardDetails, amount) {
    // Mock balance check
    return true;
  }

  async performFraudCheck(paymentDetails) {
    // Mock fraud detection
    return Math.random() * 0.3; // Random low risk score
  }

  async verifyPayment(transactionId) {
    // Mock verification
    return true;
  }

  async refundPayment(transactionId, amount) {
    try {
      // Validate refund amount
      if (!amount || amount <= 0) {
        throw new PaymentError('Invalid refund amount');
      }

      // Check if transaction exists and is refundable
      const transaction = await this.getTransaction(transactionId);
      if (!transaction) {
        throw new PaymentError('Transaction not found');
      }

      if (transaction.status !== 'completed') {
        throw new PaymentError('Can only refund completed transactions');
      }

      // Check if already refunded
      if (transaction.refunded) {
        throw new PaymentError('Transaction already refunded');
      }

      // Process refund
      return {
        refundId: this.generateTransactionId(),
        transactionId,
        amount,
        status: 'completed',
        processedAt: new Date()
      };
    } catch (error) {
      console.error('Refund processing error:', error);
      throw error;
    }
  }

  async getTransaction(transactionId) {
    // Mock transaction lookup
    return {
      id: transactionId,
      status: 'completed',
      refunded: false
    };
  }

  generateTransactionId() {
    return `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

module.exports = new PaymentService();

