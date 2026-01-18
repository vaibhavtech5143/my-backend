const Client = require("../models/client.model");
const { generateClientId } = require("../utils/idGenerator");
const docusealService = require("./docuseal.service");
const s3Service = require("./s3.service");
const emailService = require("./email.service");
const axios = require('axios');

/**
 * Maps user input options to standardized policy types
 */
const optionMap = {
  "1": "create",
  "2": "update", 
  "3": "claim",
  create: "create",
  update: "update",
  claim: "claim"
};

/**
 * Normalizes user option input to standard policy type
 * Returns null for invalid options instead of throwing errors (dynamic typing support)
 */
const normalizeOption = (option) => {
  try {
    const key = String(option || "").toLowerCase();
    const normalized = optionMap[key];
    return normalized || null;
  } catch (error) {
    // Handle any conversion errors gracefully
    return null;
  }
};

/**
 * Extracts user metadata from HTTP request for tracking
 */
const extractMetadata = (req) => {
  const userAgent = req?.headers?.['user-agent'] || '';
  return {
    ipAddress: req?.ip || req?.connection?.remoteAddress || 'unknown',
    userAgent: userAgent,
    referrer: req?.headers?.referer || req?.headers?.referrer || '',
    deviceType: /Mobile|Android|iPhone|iPad/.test(userAgent) ? 'mobile' : 'desktop',
    browser: getBrowserFromUserAgent(userAgent),
    os: getOSFromUserAgent(userAgent)
  };
};

/**
 * Determines browser type from user agent string
 */
const getBrowserFromUserAgent = (userAgent) => {
  if (userAgent.includes('Chrome')) return 'Chrome';
  if (userAgent.includes('Firefox')) return 'Firefox';
  if (userAgent.includes('Safari')) return 'Safari';
  if (userAgent.includes('Edge')) return 'Edge';
  return 'Unknown';
};

/**
 * Determines operating system from user agent string
 */
const getOSFromUserAgent = (userAgent) => {
  if (userAgent.includes('Windows')) return 'Windows';
  if (userAgent.includes('Mac')) return 'macOS';
  if (userAgent.includes('Linux')) return 'Linux';
  if (userAgent.includes('Android')) return 'Android';
  if (userAgent.includes('iOS')) return 'iOS';
  return 'Unknown';
};

/**
 * Main function to process client policy request and create DocuSeal document
 */
exports.processClientIntent = async ({ option, name, email, phone }, req = null) => {
  try {
    console.log("Starting processClientIntent with:", { option, name, email, phone });
    
    const normalizedOption = normalizeOption(option);
    
    // Handle invalid options gracefully by returning rejected promise
    if (!normalizedOption) {
      return Promise.reject(new Error("Invalid option. Use 1, 2, 3 or create/update/claim"));
    }
    
    const clientId = generateClientId();
    const metadata = extractMetadata(req);
    
    console.log("Generated clientId:", clientId, "normalized option:", normalizedOption);

    // Initialize clientData object with basic information
    const clientData = {
      name,
      email,
      phone,
      option: normalizedOption,
      clientId,
      docusealId: null,
      signingLink: null,
      status: "awaiting_signature",
      metadata: {
        ...metadata,
        source: "chatbot",
        sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      },
      timestamps: {
        conversationStarted: new Date(),
        detailsCollected: new Date(),
        documentCreated: null,  // Will be set after DocuSeal API call
        linkSent: null,        // Will be set after DocuSeal API call
        lastActivity: new Date()
      },
      events: [
        {
          type: 'conversation_started',
          timestamp: new Date(),
          description: 'User started conversation',
          data: { source: 'chatbot' }
        },
        {
          type: 'details_collected',
          timestamp: new Date(),
          description: 'User provided personal details',
          data: { name, email, phone }
        }
      ],
      metrics: {
        conversationSteps: 3,
        retryAttempts: 0,
        errorCount: 0
      },
      communications: {
        emailsSent: 0,
        smsCount: 0
      }
    };

    // Create DocuSeal envelope
    const docusealResult = await docusealService.createEnvelope({
      name,
      email,
      phone,
      option: normalizedOption,
      clientId
    });

    console.log("DocuSeal envelope created:", docusealResult);

    // Map DocuSeal status to our internal status
    const statusMap = {
      'sent': 'awaiting_signature',
      'opened': 'document_viewed',
      'completed': 'completed',
      'declined': 'failed'
    };

    // Update clientData with DocuSeal results
    clientData.docusealId = docusealResult.docusealId;
    clientData.signingLink = docusealResult.signingLink;
    clientData.status = statusMap[docusealResult.status] || 'awaiting_signature';
    clientData.timestamps.documentCreated = new Date();
    clientData.timestamps.linkSent = new Date();
    clientData.timestamps.lastActivity = new Date();

    // Add document created event
    clientData.events.push({
      type: 'document_created',
      timestamp: new Date(),
      description: 'DocuSeal document created',
      data: { docusealId: docusealResult.docusealId }
    });

    // Save client data to database
    try {
      const newClient = new Client(clientData);
      await newClient.save();
      console.log("Client saved to database successfully");
    } catch (error) {
      console.error("MongoDB error:", error.message);
      console.error("Error details:", error);
      throw new Error("Failed to save client data to database");
    }

    // Return success response with signing link
    return {
      message: `Thanks ${name}. Use the link below to sign and complete your ${normalizedOption} request.`,
      clientId,
      signingLink: clientData.signingLink,
      docusealId: clientData.docusealId,
      timestamp: new Date().toISOString(),
      trackingInfo: {
        status: 'awaiting_signature',
        stepsCompleted: 3,
        nextStep: 'document_signing'
      }
    };
  } catch (error) {
    console.error("Error in processClientIntent:", error);
    throw error;
  }
};

/**
 * Validates DocuSeal webhook payload structure and required fields
 * Supports both classic and new DocuSeal formats (including `data.*` wrapper)
 */
const validateWebhookPayload = (payload) => {
  const errors = [];

  const root = payload || {};
  const data = root.data || {};

  //
  // 1. Extract raw event
  //
  const rawEventType =
    root.event_type ||
    root.type ||
    data.event_type ||
    data.type ||
    null;

  //
  // 2. Map DocuSeal → internal semantic events
  //
  const eventMap = {
    "submission.created": "created",
    "submission.completed": "completed",             // workflow finished (may NOT have docs)
    "submitter.completed": "completed",              // signed docs available
    "submitter.opened": "viewed",
    "submitter.declined": "failed"
  };

  const eventType = eventMap[rawEventType] || rawEventType;

  //
  // 3. Resolve submission/document ID
  //
  const docusealId =
    root.submission_id ||
    root.id ||
    data.submission_id ||
    data.id ||
    data.submission?.id ||
    data.submitters?.[0]?.submission_id ||
    null;

  if (!docusealId) {
    errors.push("Missing submission ID");
  }

  //
  // 4. Resolve timestamp
  //
  const timestamp =
    root.timestamp ||
    data.timestamp ||
    data.event_timestamp ||
    new Date().toISOString();

  if (!timestamp) {
    errors.push("Missing timestamp");
  }

  //
  // 5. Resolve document URL only for completed WITH docs (submitter.completed)
  //
  const documentUrl =
    root.document_url ||
    data.combined_document_url ||
    data.documents?.[0]?.download_url ||
    data.documents?.[0]?.file_url ||
    data.signed_files?.[0]?.url ||
    null;

  //
  // 6. Do NOT require document URL for submission.completed
  // DocuSeal sends final signed docs in submitter.completed
  //
  if (eventType === "completed" && rawEventType === "submitter.completed") {
    if (!documentUrl) {
      errors.push("Missing document URL for submitter.completed event");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    extractedData: {
      docusealId,
      eventType,
      rawEventType,
      timestamp,
      documentUrl,
      payload
    }
  };
};


/**
 * Logs detailed webhook processing information for monitoring
 */
const logWebhookEvent = async (clientId, eventType, payload, status, error = null) => {
  const logData = {
    timestamp: new Date(),
    clientId,
    eventType,
    status, // 'received', 'processing', 'completed', 'failed'
    payloadSize: JSON.stringify(payload).length,
    error: error ? {
      message: error.message,
      stack: error.stack,
      code: error.code
    } : null,
    processingTime: null
  };

  // Log to console with structured format
  console.log(`[WEBHOOK] ${status.toUpperCase()}:`, {
    clientId,
    eventType,
    timestamp: logData.timestamp.toISOString(),
    error: error?.message || null
  });

  // In production, this would also log to monitoring service
  if (process.env.NODE_ENV === 'production') {
    // TODO: Send to monitoring service (e.g., DataDog, New Relic, CloudWatch)
  }

  return logData;
};

/**
 * Records webhook processing failure for monitoring
 */
const recordWebhookFailure = async (docusealId, eventType, payload, error, signature = null) => {
  const now = new Date();
  
  if (docusealId) {
    // Try to find client and record failure
    try {
      const client = await Client.findOne({ docusealId });

      console.log("Found client for docusealId:", docusealId)
      console.log("Client Data Found:" , client);
      
      if (client) {
        const webhookRecord = {
          eventType: eventType || 'unknown',
          payload: payload,
          processedAt: now,
          status: 'failed',
          errorMessage: error.message,
          signature: signature || null,
          signatureVerified: false
        };

        const failureEvent = {
          type: 'webhook_failed',
          timestamp: now,
          description: `DocuSeal webhook failed: ${error.message}`,
          data: {
            eventType: eventType || 'unknown',
            error: error.message,
            docusealId
          }
        };

        await Client.findOneAndUpdate(
          { docusealId },
          {
            $push: { 
              webhookEvents: webhookRecord,
              events: failureEvent
            },
            $inc: { 'webhookStatus.failedWebhooks': 1 },
            'timestamps.lastActivity': now
          }
        );
      }
    } catch (updateError) {
      console.error("Failed to record webhook failure:", updateError.message);
    }
  }
};

/**
 * Updates client status immediately upon webhook receipt
 */
const updateClientStatusFromWebhook = async (client, eventType, payload, signature = null, processingTime = 0) => {
  const now = new Date();
  const updateData = {
    'timestamps.lastActivity': now,
    'webhookStatus.lastWebhookReceived': now,
    $inc: { 'webhookStatus.totalWebhooksReceived': 1 }
  };

  // Map event types to client status (normalized to lowercase)
  const statusMap = {
    "submission.created": "created",
    "submission.completed": "completed",
    "submitter.completed": "completed",
    "submitter.opened": "viewed",
    "submitter.declined": "failed"
  };

  const newStatus = statusMap[eventType.toLowerCase()];
  if (newStatus) {
    updateData.status = newStatus;
    
    // Update specific timestamps based on event type
    if (newStatus === 'completed') {
      updateData['timestamps.documentSigned'] = now;
      updateData['timestamps.completed'] = now;
      updateData['webhookStatus.lastProcessedWebhook'] = now;
    } else if (newStatus === 'document_viewed') {
      updateData['timestamps.documentViewed'] = now;
    }
  }

  // Add webhook event to client's event log
  const webhookEvent = {
    type: 'webhook_received',
    timestamp: now,
    description: `DocuSeal webhook received: ${eventType}`,
    data: {
      eventType,
      docusealId: client.docusealId,
      payloadKeys: Object.keys(payload),
      processingTime
    }
  };

  // Add webhook tracking record
  const webhookRecord = {
    eventType,
    payload: payload,
    processedAt: now,
    status: 'processed',
    processingTime,
    signature: signature || null,
    signatureVerified: signature && process.env.DOCUSEAL_WEBHOOK_SECRET ? true : false
  };

  updateData.$push = { 
    events: webhookEvent,
    webhookEvents: webhookRecord
  };

  // Update client record
  await Client.findOneAndUpdate(
    { docusealId: client.docusealId },
    updateData,
    { new: true }
  );

  return newStatus;
};

/**
 * Processes different DocuSeal event types appropriately
 */
/**
 * Creates a helpdesk ticket for the client
 */
const createHelpdeskTicket = async (client) => {
  try {
    const response = await axios.post(
      'https://helpdesk-dxd-gfm.m.frappe.cloud/api/resource/HD%20Ticket',
      {
        subject: `[${client.clientId}] ${client.name} - ${client.option} Request`,
        description: `## ${client.option} Request - Document Signed\n
### Client Information
- **Name:** ${client.name}
- **Email:** ${client.email}
- **Phone:** ${client.phone || 'Not provided'}
- **Client ID:** ${client.clientId}
- **Document Type:** ${client.option}
- **Submission Date:** ${new Date().toLocaleString()}

### Document Links
- **Signed Document:** ${client.signedDocUrl || 'Document processing...'}   
- **Document ID:** ${client.docusealId || 'N/A'}

### Additional Information
This ticket was automatically generated from a completed document signing process.`,
        priority: 'Medium',
        contact_email: client.email,
        contact_name: client.name,
        ticket_type: 'POLICY CREATION', // Using a fixed valid ticket type
        status: 'Open',
        owner: 'Administrator',
        custom_fields: [
          {
            field: 'client_id',
            value: client.clientId
          },
          {
            field: 'document_id',
            value: client.docusealId || 'N/A'
          },
          {
            field: 'document_type',
            value: client.option
          }
        ]
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'token 25cca4d66f81612:62e2f106c5e5927'
        }
      }
    );

    console.log('Helpdesk ticket created:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error creating helpdesk ticket:', error.response?.data || error.message);
    throw new Error(`Failed to create helpdesk ticket: ${error.message}`);
  }
};

/**
 * Processes different DocuSeal event types appropriately
 */
const processWebhookEventType = async (client, eventType, payload) => {
  // Normalize event type by converting to lowercase and removing 'submission.' prefix if present
  const normalizedEventType = (eventType || '').toLowerCase().replace(/^submission\./, '');
  
  // Define event type categories for better processing
  const eventTypeCategories = {
    completion: [
      'completed',  // For submission.completed
      'submission.completed'  // For backward compatibility
    ],
    viewing: [
      'viewed',
      'opened',
      'document.viewed',
      'document.opened',
      'form.viewed'
    ],
    failure: [
      'failed',
      'error',
      'rejected',
      'cancelled',
      'document.failed',
      'form.declined'
    ],
    progress: [
      'started',
      'in_progress',
      'document.started',
      'signing_started',
      'form.started',
      'submission.created'
    ],
    reminder: [
      'reminder_sent',
      'email_sent',
      'sms_sent'
    ],
    expiry: [
      'expired',
      'document.expired',
      'submission.expired',
      'submission.archived'
    ]
  };

  // Determine event category
  let eventCategory = 'other';
  for (const [category, events] of Object.entries(eventTypeCategories)) {
    if (events.includes(normalizedEventType)) {
      eventCategory = category;
      break;
    }
  }

  const processingResult = { processed: true, eventType, eventCategory };

  switch (eventCategory) {
    case 'completion':
      // Handle both 'completed' and 'submission.completed' events
      if (normalizedEventType !== 'completed' && normalizedEventType !== 'submission.completed') {
        return { 
          processed: true, 
          eventType, 
          eventCategory,
          skipped: true,
          reason: `Skipping ticket creation for non-completion event: ${normalizedEventType}`
        };
      }
      
      console.log(`Processing completion event: ${eventType} (normalized: ${normalizedEventType})`);

      // Handle document completion events
      const docUrl =
        payload?.document_url ||
        payload?.file_url ||
        payload?.signed_file_url ||
        payload?.documents?.[0]?.download_url ||
        payload?.documents?.[0]?.file_url ||
        payload?.data?.document_url ||
        payload?.data?.file_url ||
        payload?.data?.signed_file_url ||
        (Array.isArray(payload?.data?.documents) &&
          (payload.data.documents[0]?.url ||
           payload.data.documents[0]?.download_url ||
           payload.data.documents[0]?.file_url)) ||
        payload?.data?.submission?.combined_document_url;

      if (docUrl) {
        try {
          // Upload signed document to S3 storage
          const key = `clients/${client.clientId}/signed-document.pdf`;
          const signedDocUrl = await s3Service.uploadFromUrl({ url: docUrl, key });

          // Update client with signed document URL
          await Client.findOneAndUpdate(
            { docusealId: client.docusealId },
            { signedDocUrl }
          );

          // Send confirmation email to client
          try {
            await emailService.sendConfirmationEmail(client.email, {
              clientId: client.clientId,
              option: client.option,
              signedDocUrl,
              completedAt: new Date().toISOString()
            });
            console.log("Confirmation email sent for completed document");
            processingResult.emailSent = true;
          } catch (emailError) {
            console.error("Error sending confirmation email:", emailError.message);
            processingResult.emailError = emailError.message;
          }

          processingResult.signedDocUrl = signedDocUrl;
          processingResult.documentProcessed = true;

          // Create helpdesk ticket for completed document
          try {
            console.log("DATA WHICH IS BEING PASSED TO CREATE HELP DESK:",client);
            
            const ticket = await createHelpdeskTicket(client);
            processingResult.helpdeskTicket = {
              id: ticket.data.name,
              url: `https://helpdesk-dxd-gfm.m.frappe.cloud/desk#Form/HD%20Ticket/${ticket.data.name}`
            };
            console.log(`Helpdesk ticket created for client ${client.clientId}: ${ticket.data.name}`);
          } catch (ticketError) {
            console.error("Error creating helpdesk ticket:", ticketError.message);
            processingResult.ticketError = ticketError.message;
          }
        } catch (s3Error) {
          console.error("Error uploading document to S3:", s3Error.message);
          processingResult.s3Error = s3Error.message;
        }
      } else {
        console.warn("No document URL found in completion event payload");
        processingResult.warning = "No document URL found";
      }
      break;

    case 'viewing':
      // Handle document viewing events
      processingResult.documentViewed = true;
      console.log(`Document viewed by client ${client.clientId}`);
      break;

    case 'failure':
      // Handle failure events
      processingResult.documentFailed = true;
      processingResult.failureReason = payload?.error_message || payload?.reason || 'Unknown failure';
      console.log(`Document failed for client ${client.clientId}: ${processingResult.failureReason}`);
      break;

    case 'progress':
      // Handle progress events
      processingResult.progressUpdate = true;
      processingResult.progressStage = normalizedEventType;
      console.log(`Document progress update for client ${client.clientId}: ${normalizedEventType}`);
      break;

    case 'reminder':
      // Handle reminder events
      processingResult.reminderSent = true;
      processingResult.reminderType = normalizedEventType;
      console.log(`Reminder sent for client ${client.clientId}: ${normalizedEventType}`);
      break;

    case 'expiry':
      // Handle expiry events
      processingResult.documentExpired = true;
      processingResult.expiryDate = payload?.expired_at || payload?.expiry_date;
      console.log(`Document expired for client ${client.clientId}`);
      break;

    default:
      // Handle other/unknown event types
      processingResult.unknownEventType = true;
      console.log(`Unknown event type processed for client ${client.clientId}: ${eventType}`);
      break;
  }

  return processingResult;
};

/**
 * Processes multiple webhook events in chronological order with enhanced error handling
 */
exports.processWebhookQueue = async (clientId, webhookEvents) => {
  if (!clientId || !Array.isArray(webhookEvents) || webhookEvents.length === 0) {
    throw new Error('clientId and webhookEvents array are required');
  }

  // Validate that client exists
  const client = await Client.findOne({ clientId });
  if (!client) {
    throw new Error(`Client not found for clientId ${clientId}`);
  }

  // Sort events by timestamp to ensure chronological processing
  // Use array index as tiebreaker for identical timestamps to ensure stable sort
  const sortedEvents = webhookEvents.map((event, index) => ({ ...event, originalIndex: index }))
    .sort((a, b) => {
      const timestampA = new Date(a.timestamp || a.created_at || a.processedAt || 0);
      const timestampB = new Date(b.timestamp || b.created_at || b.processedAt || 0);
      const timeDiff = timestampA - timestampB;
      
      // If timestamps are identical, use original array index as tiebreaker for stable sort
      return timeDiff !== 0 ? timeDiff : a.originalIndex - b.originalIndex;
    });

  const results = [];
  let successCount = 0;
  let failureCount = 0;
  
  console.log(`Processing ${sortedEvents.length} webhook events for client ${clientId} in chronological order`);

  for (let i = 0; i < sortedEvents.length; i++) {
    const event = sortedEvents[i];
    const eventIndex = i + 1;
    
    try {
      console.log(`Processing event ${eventIndex}/${sortedEvents.length}: ${event.eventType || 'unknown'}`);
      
      // Add sequence information to the event
      const eventWithSequence = {
        ...event,
        sequenceNumber: eventIndex,
        totalEvents: sortedEvents.length
      };

      const result = await exports.handleDocusealWebhook(event.payload, event.signature);
      
      results.push({
        sequenceNumber: eventIndex,
        eventType: event.eventType || event.payload?.event_type || 'unknown',
        timestamp: event.timestamp || event.created_at,
        status: 'processed',
        processingTime: result.processingTime,
        result
      });
      
      successCount++;
      console.log(`Event ${eventIndex} processed successfully`);
      
    } catch (error) {
      results.push({
        sequenceNumber: eventIndex,
        eventType: event.eventType || event.payload?.event_type || 'unknown',
        timestamp: event.timestamp || event.created_at,
        status: 'failed',
        error: error.message,
        errorCode: error.code || 'WEBHOOK_PROCESSING_ERROR'
      });
      
      failureCount++;
      
      // Log error but continue processing other events
      console.error(`Failed to process webhook event ${eventIndex} for client ${clientId}:`, {
        error: error.message,
        eventType: event.eventType,
        timestamp: event.timestamp
      });

      // Record the failure in client's webhook events
      try {
        await Client.findOneAndUpdate(
          { clientId },
          {
            $push: {
              webhookEvents: {
                eventType: event.eventType || 'unknown',
                payload: event.payload,
                processedAt: new Date(),
                status: 'failed',
                errorMessage: error.message,
                sequenceNumber: eventIndex
              }
            },
            $inc: { 'webhookStatus.failedWebhooks': 1 },
            'timestamps.lastActivity': new Date()
          }
        );
      } catch (updateError) {
        console.error(`Failed to record webhook failure for event ${eventIndex}:`, updateError.message);
      }
    }
  }

  // Update client with batch processing summary
  try {
    await Client.findOneAndUpdate(
      { clientId },
      {
        $push: {
          events: {
            type: 'webhook_batch_processed',
            timestamp: new Date(),
            description: `Processed ${sortedEvents.length} webhook events in batch`,
            data: {
              totalEvents: sortedEvents.length,
              successCount,
              failureCount,
              processingOrder: 'chronological'
            }
          }
        },
        'timestamps.lastActivity': new Date()
      }
    );
  } catch (updateError) {
    console.error('Failed to record batch processing summary:', updateError.message);
  }

  console.log(`Batch processing completed for client ${clientId}: ${successCount} successful, ${failureCount} failed`);

  return results;
};

/**
 * Enhanced DocuSeal webhook handler with comprehensive validation and monitoring
 */
exports.handleDocusealWebhook = async (payload, signature = null) => {
  const startTime = Date.now();
  let client = null;
  let logData = null;

  try {
    // Step 1: Validate webhook payload structure
    const validation = validateWebhookPayload(payload);
    if (!validation.isValid) {
      const error = new Error(`Invalid webhook payload: ${validation.errors.join(', ')}`);
      await logWebhookEvent(null, 'unknown', payload, 'failed', error);
      throw error;
    }

    const { docusealId, eventType, rawEventType, documentUrl } = validation.extractedData;

    // Step 2: Verify webhook signature if provided
    if (signature && process.env.DOCUSEAL_WEBHOOK_SECRET) {
      const docusealService = require('./docuseal.service');
      const isValidSignature = docusealService.verifyWebhookSignature(
        payload, 
        signature, 
        process.env.DOCUSEAL_WEBHOOK_SECRET
      );
      
      if (!isValidSignature) {
        const error = new Error('Invalid webhook signature');
        await logWebhookEvent(null, eventType, payload, 'failed', error);
        throw error;
      }
    }

    // Step 3: Find client by DocuSeal ID
    client = await Client.findOne({ docusealId });
    if (!client) {
      const error = new Error(`Client not found for docusealId ${docusealId}`);
      await logWebhookEvent(null, eventType, payload, 'failed', error);
      throw error;
    }

    // Step 4: Log webhook receipt
    logData = await logWebhookEvent(client.clientId, eventType, payload, 'processing');

    // Step 5: Update client status immediately
    const newStatus = await updateClientStatusFromWebhook(client, eventType, payload, signature, Date.now() - startTime);

    // Step 6: Process event type specific logic
    const processingResult = await processWebhookEventType(client, eventType, payload);

    // Step 7: Log successful completion
    const processingTime = Date.now() - startTime;
    await logWebhookEvent(client.clientId, eventType, payload, 'completed');

    console.log(`Webhook processed successfully in ${processingTime}ms:`, {
      clientId: client.clientId,
      eventType,
      newStatus,
      processingResult
    });

    return {
      success: true,
      clientId: client.clientId,
      eventType,
      newStatus,
      processingTime,
      ...processingResult
    };

  } catch (error) {
    // Log error with full context
    const processingTime = Date.now() - startTime;
    await logWebhookEvent(
      client?.clientId || null, 
      (payload?.event_type || payload?.type || payload?.status || payload?.data?.event_type || payload?.data?.status) || 'unknown', 
      payload, 
      'failed', 
      error
    );

    // Record webhook failure in client record if possible
    const docusealId =
      payload?.submission_id ||
      payload?.id ||
      payload?.envelope_id ||
      payload?.data?.submission_id ||
      payload?.data?.id ||
      (payload?.data?.submission && (payload.data.submission.id || payload.data.submission.submission_id));
    if (docusealId) {
      await recordWebhookFailure(
        docusealId, 
        (payload?.event_type || payload?.type || payload?.status) || 'unknown', 
        payload, 
        error, 
        signature
      );
    }

    console.error("Enhanced webhook processing failed:", {
      error: error.message,
      clientId: client?.clientId || null,
      processingTime
    });

    // Re-throw for controller to handle HTTP response
    throw error;
  }
};

/**
 * Gets current status and progress of a client's policy request
 */
exports.getClientStatus = async (clientId) => {
  const client = await Client.findOne({ clientId });
  if (!client) {
    throw new Error(`Client not found for clientId ${clientId}`);
  }

  return {
    clientId: client.clientId,
    status: client.status,
    option: client.option,
    name: client.name,
    email: client.email,
    signedDocUrl: client.signedDocUrl || null,
    timestamps: client.timestamps || { createdAt: client.createdAt },
    metrics: client.metrics || {},
    lastActivity: client.timestamps?.lastActivity || client.updatedAt || client.createdAt,
    progress: {
      stepsCompleted: client.metrics?.conversationSteps || 0,
      timeElapsed: Date.now() - (client.timestamps?.conversationStarted || client.createdAt),
      currentStage: client.status
    }
  };
};

/**
 * Gets paginated list of all clients with filtering options
 */
exports.getAllClients = async (options = {}) => {
  const {
    page = 1,
    limit = 50,
    status,
    option,
    dateFrom,
    dateTo,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = options;

  // Build query filters
  const query = {};
  if (status) query.status = status;
  if (option) query.option = option;
  if (dateFrom || dateTo) {
    query.createdAt = {};
    if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
    if (dateTo) query.createdAt.$lte = new Date(dateTo);
  }

  // Build sort object
  const sort = {};
  sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

  // Execute query with pagination
  const clients = await Client.find(query)
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .select('-events') // Exclude events for performance
    .lean();

  const total = await Client.countDocuments(query);

  return {
    clients,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
};

/**
 * Gets a single client by database ID
 */
exports.getClientById = async (id) => {
  const client = await Client.findById(id).lean();
  if (!client) {
    throw new Error(`Client not found for id ${id}`);
  }
  return client;
};

/**
 * Generates comprehensive analytics for client data
 */
exports.getClientAnalytics = async (dateRange = {}) => {
  const startDate = dateRange.start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const endDate = dateRange.end || new Date();

  const analytics = await Client.aggregate([
    {
      $match: {
        createdAt: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: null,
        totalClients: { $sum: 1 },
        completedClients: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
        },
        pendingClients: {
          $sum: { $cond: [{ $eq: ['$status', 'awaiting_signature'] }, 1, 0] }
        },
        failedClients: {
          $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
        },
        averageTimeToComplete: {
          $avg: {
            $cond: [
              { $and: [{ $ne: ['$metrics.timeToComplete', null] }, { $gt: ['$metrics.timeToComplete', 0] }] },
              '$metrics.timeToComplete',
              null
            ]
          }
        },
        totalConversationSteps: { $sum: '$metrics.conversationSteps' },
        totalErrors: { $sum: '$metrics.errorCount' },
        optionBreakdown: { $push: '$option' },
        deviceBreakdown: { $push: '$metadata.deviceType' },
        browserBreakdown: { $push: '$metadata.browser' }
      }
    },
    {
      $project: {
        totalClients: 1,
        completedClients: 1,
        pendingClients: 1,
        failedClients: 1,
        completionRate: {
          $cond: [
            { $gt: ['$totalClients', 0] },
            { $multiply: [{ $divide: ['$completedClients', '$totalClients'] }, 100] },
            0
          ]
        },
        averageTimeToCompleteMinutes: {
          $cond: [
            { $ne: ['$averageTimeToComplete', null] },
            { $divide: ['$averageTimeToComplete', 60000] },
            null
          ]
        },
        averageStepsPerClient: {
          $cond: [
            { $gt: ['$totalClients', 0] },
            { $divide: ['$totalConversationSteps', '$totalClients'] },
            0
          ]
        },
        errorRate: {
          $cond: [
            { $gt: ['$totalClients', 0] },
            { $multiply: [{ $divide: ['$totalErrors', '$totalClients'] }, 100] },
            0
          ]
        },
        optionBreakdown: 1,
        deviceBreakdown: 1,
        browserBreakdown: 1
      }
    }
  ]);

  const result = analytics[0] || {
    totalClients: 0,
    completedClients: 0,
    pendingClients: 0,
    failedClients: 0,
    completionRate: 0,
    averageTimeToCompleteMinutes: null,
    averageStepsPerClient: 0,
    errorRate: 0,
    optionBreakdown: [],
    deviceBreakdown: [],
    browserBreakdown: []
  };

  // Process breakdown arrays into count objects
  const processBreakdown = (arr) => {
    const counts = {};
    arr.forEach(item => {
      if (item) {
        counts[item] = (counts[item] || 0) + 1;
      }
    });
    return counts;
  };

  result.optionStats = processBreakdown(result.optionBreakdown);
  result.deviceStats = processBreakdown(result.deviceBreakdown);
  result.browserStats = processBreakdown(result.browserBreakdown);

  delete result.optionBreakdown;
  delete result.deviceBreakdown;
  delete result.browserBreakdown;

  return {
    dateRange: { startDate, endDate },
    analytics: result
  };
};

/**
 * Gets all events for a specific client
 */
exports.getClientEvents = async (clientId) => {
  const client = await Client.findOne({ clientId }).select('events').lean();
  if (!client) {
    throw new Error(`Client not found for clientId ${clientId}`);
  }
  return client.events || [];
};

/**
 * Adds a new event to a client's event log
 */
exports.addClientEvent = async (clientId, eventType, eventData = {}, description = '') => {
  const event = {
    type: eventType,
    timestamp: new Date(),
    data: eventData,
    description
  };

  await Client.findOneAndUpdate(
    { clientId },
    {
      $push: { events: event },
      $set: { 'timestamps.lastActivity': new Date() }
    }
  );

  return event;
};