const chatbotService = require("../services/chatbot.service");
const Client = require("../models/client.model");

/**
 * Initiates chatbot conversation by showing available policy options
 */
exports.startChat = (req, res) => {
  res.json({
    message: "Hi! I can help with policies. Choose an option to continue:",
    options: [
      { id: 1, key: "create", label: "Create policy" },
      { id: 2, key: "update", label: "Update policy" },
      { id: 3, key: "claim", label: "Claim policy" }
    ]
  });
};

/**
 * Processes user details and creates DocuSeal document for signing
 */
exports.collectUserDetails = async (req, res) => {
  try {
    const { option, name, email, phone } = req.body;
    console.log("Received request body:", req.body);
    
    // Validate required fields
    if (!option || !name || !email || !phone) {
      return res.status(400).json({ error: "option, name, email, and phone are required" });
    }

    console.log("Processing client intent with:", { option, name, email, phone });
    
    // Process the client request and create DocuSeal document
    const result = await chatbotService.processClientIntent({ option, name, email, phone }, req);
    console.log("Client intent processed successfully:", result);
    
    res.json(result);
  } catch (err) {
    console.error("collectUserDetails error:", err);
    console.error("Error stack:", err.stack);
    res.status(500).json({ 
      error: "Failed to process request",
      details: err.message 
    });
  }
};

/**
 * Handles webhook from DocuSeal when document is signed
 */
exports.handleDocusealWebhook = async (req, res) => {
  try {
    // Lightweight debug log for webhook visibility
    console.log("DocuSeal webhook received:", {
      path: req.path,
      method: req.method,
      event_type: req.body?.event_type || req.body?.data?.event_type,
      timestamp: req.body?.timestamp || req.body?.data?.timestamp,
      hasDataWrapper: !!req.body?.data
    });

    // Extract signature from headers for verification
    const signature = req.headers['x-docuseal-signature'] || 
                     req.headers['x-signature'] || 
                     req.headers['signature'];
    
    // Process webhook with enhanced validation and monitoring
    const result = await chatbotService.handleDocusealWebhook(req.body, signature);
    
    // Enhanced confirmation response with detailed information
    const confirmationResponse = {
      received: true,
      processed: true,
      confirmation: {
        timestamp: new Date().toISOString(),
        clientId: result.clientId,
        eventType: result.eventType,
        status: 'confirmed',
        processingTime: result.processingTime,
        sequenceId: `wh_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      },
      webhook: {
        payloadSize: JSON.stringify(req.body).length,
        signatureVerified: signature && process.env.DOCUSEAL_WEBHOOK_SECRET ? true : false,
        eventCategory: result.eventCategory || 'other'
      },
      client: {
        id: result.clientId,
        newStatus: result.newStatus,
        lastActivity: new Date().toISOString()
      },
      processing: {
        documentProcessed: result.documentProcessed || false,
        emailSent: result.emailSent || false,
        s3Upload: result.signedDocUrl ? true : false
      }
    };

    // Add any warnings or errors to the response
    if (result.warning) {
      confirmationResponse.warnings = [result.warning];
    }
    if (result.emailError) {
      confirmationResponse.warnings = confirmationResponse.warnings || [];
      confirmationResponse.warnings.push(`Email error: ${result.emailError}`);
    }
    if (result.s3Error) {
      confirmationResponse.warnings = confirmationResponse.warnings || [];
      confirmationResponse.warnings.push(`S3 error: ${result.s3Error}`);
    }

    // Return success response with comprehensive confirmation details
    res.json(confirmationResponse);
  } catch (err) {
    console.error("handleDocusealWebhook error", err);
    
    // Enhanced error response with detailed error information
    const errorResponse = {
      received: true,
      processed: false,
      error: {
        timestamp: new Date().toISOString(),
        type: err.message.includes('Invalid webhook signature') ? 'SIGNATURE_VERIFICATION_FAILED' :
              err.message.includes('Invalid webhook payload') ? 'PAYLOAD_VALIDATION_FAILED' :
              err.message.includes('Client not found') ? 'CLIENT_NOT_FOUND' : 'PROCESSING_ERROR',
        message: err.message,
        sequenceId: `wh_err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      },
      webhook: {
        payloadSize: req.body ? JSON.stringify(req.body).length : 0,
        signatureProvided: !!(req.headers['x-docuseal-signature'] || 
                             req.headers['x-signature'] || 
                             req.headers['signature'])
      }
    };
    
    // Return appropriate HTTP status based on error type
    if (err.message.includes('Invalid webhook signature')) {
      res.status(401).json(errorResponse);
    } else if (err.message.includes('Invalid webhook payload')) {
      res.status(400).json(errorResponse);
    } else if (err.message.includes('Client not found')) {
      res.status(404).json(errorResponse);
    } else {
      res.status(500).json(errorResponse);
    }
  }
};

/**
 * Handles general chatbot messages (for future conversation features)
 */
exports.handleMessage = async (req, res) => {
  try {
    const { message, step, userData } = req.body;
    
    // This could be expanded for more complex conversation handling
    res.json({
      response: "Message received",
      nextStep: step,
      data: userData
    });
  } catch (err) {
    console.error("handleMessage error:", err);
    res.status(500).json({ error: "Failed to process message" });
  }
};

/**
 * Gets current status and progress of a client's policy request
 */
exports.getClientStatus = async (req, res) => {
  try {
    const { clientId } = req.params;
    const status = await chatbotService.getClientStatus(clientId);
    res.json(status);
  } catch (err) {
    console.error("getClientStatus error:", err);
    res.status(500).json({ error: "Failed to get client status" });
  }
};

/**
 * Gets paginated list of all clients with filtering options (Admin endpoint)
 */
exports.getAllClients = async (req, res) => {
  try {
    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 50,
      status: req.query.status,
      option: req.query.option,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      sortBy: req.query.sortBy || 'createdAt',
      sortOrder: req.query.sortOrder || 'desc'
    };
    
    const result = await chatbotService.getAllClients(options);
    res.json(result);
  } catch (err) {
    console.error("getAllClients error:", err);
    res.status(500).json({ error: "Failed to fetch clients" });
  }
};

/**
 * Gets a single client by database ID (Admin endpoint)
 */
exports.getClientById = async (req, res) => {
  try {
    const { id } = req.params;
    const client = await chatbotService.getClientById(id);
    res.json(client);
  } catch (err) {
    console.error("getClientById error:", err);
    res.status(500).json({ error: "Failed to fetch client" });
  }
};

/**
 * Gets comprehensive analytics for client data (Admin endpoint)
 */
exports.getClientAnalytics = async (req, res) => {
  try {
    const dateRange = {};
    if (req.query.startDate) dateRange.start = new Date(req.query.startDate);
    if (req.query.endDate) dateRange.end = new Date(req.query.endDate);
    
    const analytics = await chatbotService.getClientAnalytics(dateRange);
    res.json(analytics);
  } catch (err) {
    console.error("getClientAnalytics error:", err);
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
};

/**
 * Gets all events for a specific client (Admin endpoint)
 */
exports.getClientEvents = async (req, res) => {
  try {
    const { clientId } = req.params;
    const events = await chatbotService.getClientEvents(clientId);
    res.json({ clientId, events });
  } catch (err) {
    console.error("getClientEvents error:", err);
    res.status(500).json({ error: "Failed to fetch client events" });
  }
};

/**
 * Adds a new event to a client's event log (Admin endpoint)
 */
exports.addClientEvent = async (req, res) => {
  try {
    const { clientId } = req.params;
    const { eventType, eventData, description } = req.body;
    
    if (!eventType) {
      return res.status(400).json({ error: "eventType is required" });
    }
    
    const event = await chatbotService.addClientEvent(clientId, eventType, eventData, description);
    res.json({ success: true, event });
  } catch (err) {
    console.error("addClientEvent error:", err);
    res.status(500).json({ error: "Failed to add client event" });
  }
};

/**
 * Processes multiple webhook events in chronological order
 */
exports.processBatchWebhooks = async (req, res) => {
  try {
    const { clientId, webhookEvents } = req.body;
    
    if (!clientId || !Array.isArray(webhookEvents) || webhookEvents.length === 0) {
      return res.status(400).json({ 
        error: "clientId and webhookEvents array are required" 
      });
    }

    const results = await chatbotService.processWebhookQueue(clientId, webhookEvents);
    
    const summary = {
      totalEvents: results.length,
      processed: results.filter(r => r.status === 'processed').length,
      failed: results.filter(r => r.status === 'failed').length
    };

    res.json({
      success: true,
      clientId,
      summary,
      results
    });
  } catch (err) {
    console.error("processBatchWebhooks error:", err);
    res.status(500).json({ 
      error: "Failed to process batch webhooks",
      details: err.message 
    });
  }
};

/**
 * Test endpoint to simulate DocuSeal webhook events (for development)
 */
exports.simulateWebhook = async (req, res) => {
  try {
    const { 
      docusealId, 
      eventType = 'completed', 
      includeSignature = false,
      clientId,
      customPayload = {}
    } = req.body;
    
    if (!docusealId && !clientId) {
      return res.status(400).json({ 
        error: "Either docusealId or clientId is required" 
      });
    }

    // If clientId provided, find the docusealId
    let targetDocusealId = docusealId;
    if (clientId && !docusealId) {
      const client = await chatbotService.getClientStatus(clientId);
      targetDocusealId = client.docusealId;
      if (!targetDocusealId) {
        return res.status(404).json({
          error: "Client found but no docusealId associated"
        });
      }
    }

    // Define event type specific payload templates
    const eventTypeTemplates = {
      completed: {
        submission_id: targetDocusealId,
        event_type: 'completed',
        status: 'completed',
        timestamp: new Date().toISOString(),
        document_url: `https://mock-docuseal.com/documents/${targetDocusealId}/signed.pdf`,
        documents: [{
          download_url: `https://mock-docuseal.com/documents/${targetDocusealId}/signed.pdf`,
          file_url: `https://mock-docuseal.com/documents/${targetDocusealId}/signed.pdf`,
          name: 'signed_document.pdf'
        }],
        submitter: {
          email: 'test@example.com',
          name: 'Test User',
          signed_at: new Date().toISOString()
        }
      },
      viewed: {
        submission_id: targetDocusealId,
        event_type: 'viewed',
        status: 'viewed',
        timestamp: new Date().toISOString(),
        submitter: {
          email: 'test@example.com',
          name: 'Test User',
          viewed_at: new Date().toISOString()
        }
      },
      failed: {
        submission_id: targetDocusealId,
        event_type: 'failed',
        status: 'failed',
        timestamp: new Date().toISOString(),
        error_message: 'Document signing failed',
        reason: 'User declined to sign',
        submitter: {
          email: 'test@example.com',
          name: 'Test User'
        }
      },
      started: {
        submission_id: targetDocusealId,
        event_type: 'started',
        status: 'started',
        timestamp: new Date().toISOString(),
        submitter: {
          email: 'test@example.com',
          name: 'Test User',
          started_at: new Date().toISOString()
        }
      },
      reminder_sent: {
        submission_id: targetDocusealId,
        event_type: 'reminder_sent',
        status: 'pending',
        timestamp: new Date().toISOString(),
        reminder_type: 'email',
        submitter: {
          email: 'test@example.com',
          name: 'Test User'
        }
      },
      expired: {
        submission_id: targetDocusealId,
        event_type: 'expired',
        status: 'expired',
        timestamp: new Date().toISOString(),
        expired_at: new Date().toISOString(),
        submitter: {
          email: 'test@example.com',
          name: 'Test User'
        }
      }
    };

    // Get base payload template or use custom
    const basePayload = eventTypeTemplates[eventType] || eventTypeTemplates.completed;
    
    // Merge with custom payload if provided
    const mockPayload = {
      ...basePayload,
      ...customPayload,
      // Ensure critical fields are not overridden
      submission_id: targetDocusealId,
      event_type: eventType,
      timestamp: new Date().toISOString()
    };

    // Generate mock signature if requested
    let signature = null;
    if (includeSignature && process.env.DOCUSEAL_WEBHOOK_SECRET) {
      const crypto = require('crypto');
      signature = crypto
        .createHmac('sha256', process.env.DOCUSEAL_WEBHOOK_SECRET)
        .update(JSON.stringify(mockPayload))
        .digest('hex');
    }

    // Process the simulated webhook
    const result = await chatbotService.handleDocusealWebhook(mockPayload, signature);
    
    res.json({
      success: true,
      message: "Webhook simulation completed",
      simulation: {
        eventType,
        docusealId: targetDocusealId,
        clientId: result.clientId,
        signatureGenerated: !!signature,
        payloadSize: JSON.stringify(mockPayload).length
      },
      mockPayload,
      signature: signature || null,
      result
    });
  } catch (err) {
    console.error("simulateWebhook error:", err);
    res.status(500).json({ 
      error: "Failed to simulate webhook",
      details: err.message,
      type: err.message.includes('Client not found') ? 'CLIENT_NOT_FOUND' : 'SIMULATION_ERROR'
    });
  }
};

/**
 * Test endpoint to simulate multiple webhook events in sequence (for development)
 */
exports.simulateWebhookSequence = async (req, res) => {
  try {
    const { 
      docusealId, 
      clientId,
      eventSequence = ['started', 'viewed', 'completed'],
      delayBetweenEvents = 1000,
      includeSignature = false
    } = req.body;
    
    if (!docusealId && !clientId) {
      return res.status(400).json({ 
        error: "Either docusealId or clientId is required" 
      });
    }

    // If clientId provided, find the docusealId
    let targetDocusealId = docusealId;
    if (clientId && !docusealId) {
      const client = await chatbotService.getClientStatus(clientId);
      targetDocusealId = client.docusealId;
      if (!targetDocusealId) {
        return res.status(404).json({
          error: "Client found but no docusealId associated"
        });
      }
    }

    const results = [];
    const startTime = Date.now();

    for (let i = 0; i < eventSequence.length; i++) {
      const eventType = eventSequence[i];
      
      try {
        // Simulate each event with a slight delay
        if (i > 0 && delayBetweenEvents > 0) {
          await new Promise(resolve => setTimeout(resolve, delayBetweenEvents));
        }

        // Create event-specific payload
        const eventPayload = {
          docusealId: targetDocusealId,
          eventType,
          includeSignature,
          customPayload: {
            sequence_number: i + 1,
            total_events: eventSequence.length,
            simulation_id: `seq_${startTime}_${Math.random().toString(36).substr(2, 9)}`
          }
        };

        // Use the existing simulateWebhook logic
        const mockRequest = { body: eventPayload };
        const mockResponse = {
          json: (data) => data,
          status: (code) => ({ json: (data) => ({ status: code, ...data }) })
        };

        // Simulate the webhook
        const simulationResult = await new Promise((resolve, reject) => {
          const originalSimulate = exports.simulateWebhook;
          exports.simulateWebhook(mockRequest, {
            json: resolve,
            status: (code) => ({ json: (data) => reject({ status: code, ...data }) })
          });
        });

        results.push({
          sequenceNumber: i + 1,
          eventType,
          status: 'success',
          timestamp: new Date().toISOString(),
          result: simulationResult
        });

      } catch (error) {
        results.push({
          sequenceNumber: i + 1,
          eventType,
          status: 'failed',
          timestamp: new Date().toISOString(),
          error: error.message || error
        });
      }
    }

    const totalTime = Date.now() - startTime;

    res.json({
      success: true,
      message: "Webhook sequence simulation completed",
      simulation: {
        docusealId: targetDocusealId,
        totalEvents: eventSequence.length,
        successfulEvents: results.filter(r => r.status === 'success').length,
        failedEvents: results.filter(r => r.status === 'failed').length,
        totalTime,
        averageTimePerEvent: Math.round(totalTime / eventSequence.length)
      },
      eventSequence,
      results
    });

  } catch (err) {
    console.error("simulateWebhookSequence error:", err);
    res.status(500).json({ 
      error: "Failed to simulate webhook sequence",
      details: err.message 
    });
  }
};
exports.getWebhookStats = async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const stats = await Client.aggregate([
      {
        $match: {
          'webhookStatus.lastWebhookReceived': { $gte: startDate }
        }
      },
      {
        $group: {
          _id: null,
          totalWebhooks: { $sum: '$webhookStatus.totalWebhooksReceived' },
          failedWebhooks: { $sum: '$webhookStatus.failedWebhooks' },
          clientsWithWebhooks: { $sum: 1 },
          avgWebhooksPerClient: { $avg: '$webhookStatus.totalWebhooksReceived' }
        }
      }
    ]);

    const result = stats[0] || {
      totalWebhooks: 0,
      failedWebhooks: 0,
      clientsWithWebhooks: 0,
      avgWebhooksPerClient: 0
    };

    result.successRate = result.totalWebhooks > 0 
      ? ((result.totalWebhooks - result.failedWebhooks) / result.totalWebhooks * 100).toFixed(2)
      : 100;

    res.json({
      period: `Last ${days} days`,
      stats: result
    });
  } catch (err) {
    console.error("getWebhookStats error:", err);
    res.status(500).json({ error: "Failed to get webhook statistics" });
  }
};

/**
 * Gets webhook processing statistics for monitoring
 */
exports.getWebhookStats = async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const stats = await Client.aggregate([
      {
        $match: {
          'webhookStatus.lastWebhookReceived': { $gte: startDate }
        }
      },
      {
        $group: {
          _id: null,
          totalWebhooks: { $sum: '$webhookStatus.totalWebhooksReceived' },
          failedWebhooks: { $sum: '$webhookStatus.failedWebhooks' },
          clientsWithWebhooks: { $sum: 1 },
          avgWebhooksPerClient: { $avg: '$webhookStatus.totalWebhooksReceived' }
        }
      }
    ]);

    const result = stats[0] || {
      totalWebhooks: 0,
      failedWebhooks: 0,
      clientsWithWebhooks: 0,
      avgWebhooksPerClient: 0
    };

    result.successRate = result.totalWebhooks > 0 
      ? ((result.totalWebhooks - result.failedWebhooks) / result.totalWebhooks * 100).toFixed(2)
      : 100;

    res.json({
      period: `Last ${days} days`,
      stats: result
    });
  } catch (err) {
    console.error("getWebhookStats error:", err);
    res.status(500).json({ error: "Failed to get webhook statistics" });
  }
};
exports.testDocuSealConnection = async (req, res) => {
  try {
    const docusealService = require("../services/docuseal.service");
    
    console.log("Testing DocuSeal connection...");
    
    // List all templates
    const templates = await docusealService.listTemplates();
    
    res.json({
      success: true,
      message: "DocuSeal connection successful",
      templates: templates,
      currentConfig: {
        apiUrl: process.env.DOCUSEAL_API_URL,
        templateId: process.env.DOCUSEAL_TEMPLATE_ID,
        hasApiKey: !!process.env.DOCUSEAL_API_KEY
      }
    });
  } catch (err) {
    console.error("testDocuSealConnection error:", err);
    res.status(500).json({ 
      error: "Failed to connect to DocuSeal",
      details: err.message,
      currentConfig: {
        apiUrl: process.env.DOCUSEAL_API_URL,
        templateId: process.env.DOCUSEAL_TEMPLATE_ID,
        hasApiKey: !!process.env.DOCUSEAL_API_KEY
      }
    });
  }
};