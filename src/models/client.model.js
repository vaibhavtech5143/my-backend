const mongoose = require("mongoose");

// Sub-schema for tracking events
const EventSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['conversation_started', 'option_selected', 'details_collected', 'document_created', 'link_sent', 'document_viewed', 'document_signed', 'document_completed', 'email_sent', 'webhook_received', 'webhook_processed', 'webhook_failed', 'error_occurred', 'status_changed']
  },
  timestamp: { type: Date, default: Date.now },
  data: mongoose.Schema.Types.Mixed, // Store any additional event data
  description: String
});

const ClientSchema = new mongoose.Schema({
  // Basic user info
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: String,
  
  // Policy request info
  option: { type: String, required: true }, // create, update, claim
  clientId: { type: String, required: true, unique: true },
  
  // Document processing
  docusealId: String,
  signingLink: String,
  signedDocUrl: String,
  
  // Status tracking
  status: { 
    type: String, 
    default: "conversation_started",
    enum: ["conversation_started", "details_collected", "document_created", "awaiting_signature", "document_viewed", "completed", "failed"]
  },
  
  // Detailed timestamps
  timestamps: {
    conversationStarted: { type: Date, default: Date.now },
    detailsCollected: Date,
    documentCreated: Date,
    linkSent: Date,
    documentViewed: Date,
    documentSigned: Date,
    completed: Date,
    lastActivity: { type: Date, default: Date.now }
  },
  
  // Event tracking - comprehensive audit trail
  events: [EventSchema],
  
  // Technical details
  metadata: {
    ipAddress: String,
    userAgent: String,
    source: { type: String, default: "chatbot" },
    referrer: String,
    sessionId: String,
    deviceType: String, // mobile, desktop, tablet
    browser: String,
    os: String
  },
  
  // Communication tracking
  communications: {
    emailsSent: { type: Number, default: 0 },
    lastEmailSent: Date,
    smsCount: { type: Number, default: 0 },
    lastSmsSent: Date
  },
  
  // Performance metrics
  metrics: {
    timeToComplete: Number, // milliseconds from start to completion
    conversationSteps: { type: Number, default: 0 },
    retryAttempts: { type: Number, default: 0 },
    errorCount: { type: Number, default: 0 }
  },
  
  // Webhook tracking
  webhookEvents: [{
    eventType: String,
    payload: mongoose.Schema.Types.Mixed,
    processedAt: Date,
    status: { 
      type: String, 
      enum: ['received', 'processing', 'processed', 'failed', 'retrying'],
      default: 'received'
    },
    errorMessage: String,
    processingTime: Number, // milliseconds
    signature: String,
    signatureVerified: Boolean
  }],
  webhookStatus: {
    lastWebhookReceived: Date,
    totalWebhooksReceived: { type: Number, default: 0 },
    failedWebhooks: { type: Number, default: 0 },
    lastProcessedWebhook: Date
  },
  
  // Additional notes and tags
  notes: String,
  tags: [String],
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  
  // Timestamps (keeping for backward compatibility)
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Middleware to update timestamps and add events
ClientSchema.pre('save', function() {
  this.updatedAt = new Date();
  
  // Initialize timestamps if not exists
  if (!this.timestamps) {
    this.timestamps = {};
  }
  this.timestamps.lastActivity = new Date();
  
  // Update specific timestamps based on status changes
  if (this.isModified('status')) {
    const now = new Date();
    switch (this.status) {
      case 'details_collected':
        if (!this.timestamps.detailsCollected) {
          this.timestamps.detailsCollected = now;
        }
        break;
      case 'document_created':
        if (!this.timestamps.documentCreated) {
          this.timestamps.documentCreated = now;
        }
        break;
      case 'awaiting_signature':
        if (!this.timestamps.linkSent) {
          this.timestamps.linkSent = now;
        }
        break;
      case 'completed':
        if (!this.timestamps.completed) {
          this.timestamps.completed = now;
          // Calculate time to complete
          if (this.metrics && this.timestamps.conversationStarted) {
            this.metrics.timeToComplete = now - this.timestamps.conversationStarted;
          }
        }
        break;
    }
  }
});

// Add indexes for better performance (remove duplicate clientId index)
ClientSchema.index({ email: 1 });
ClientSchema.index({ status: 1 });
ClientSchema.index({ createdAt: -1 });
ClientSchema.index({ 'timestamps.lastActivity': -1 });
ClientSchema.index({ option: 1 });
ClientSchema.index({ 'metadata.source': 1 });

module.exports = mongoose.model("Client", ClientSchema);
