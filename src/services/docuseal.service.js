const axios = require("axios");

const DOCUSEAL_API_URL = (process.env.DOCUSEAL_API_URL);
const DOCUSEAL_TEMPLATE_ID = process.env.DOCUSEAL_TEMPLATE_ID;
const DOCUSEAL_API_KEY = process.env.DOCUSEAL_API_KEY;

// Helper function to make authenticated requests to DocuSeal
async function makeDocuSealRequest(method, endpoint, data = null) {
  const url = `${DOCUSEAL_API_URL}${endpoint}`;
  
  // Log the API key being used (redacted for security)
  const logSuffix = DOCUSEAL_API_KEY ? `*****${DOCUSEAL_API_KEY.slice(-4)}` : 'NOT SET';
  console.log(`Making ${method} request to: ${url}`);
  console.log(`Using API key: ${logSuffix}`);
  
  const config = {
    method,
    url,
    headers: {
      'X-Auth-Token': DOCUSEAL_API_KEY,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    timeout: 30000
  };

  if (data) {
    console.log('Request data:', JSON.stringify(data, null, 2));
    config.data = data;
  }

  try {
    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error(`DocuSeal API Error (${method} ${endpoint}):`, {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message
    });
    throw error;
  }
}

/**
 * Creates a new DocuSeal submission for document signing
 */
exports.createEnvelope = async ({ name, email, phone, option, clientId }) => {
  try {
    console.log("Creating DocuSeal submission...");
    
    // First, get the template details to get the correct role
    console.log(`Fetching template details for ID: ${DOCUSEAL_TEMPLATE_ID}`);
    const template = await makeDocuSealRequest('GET', `/api/templates/${DOCUSEAL_TEMPLATE_ID}`);
    console.log(`Template details:`, JSON.stringify(template, null, 2));
    
    // Get the first available role from the template
    const role = template.submitters?.[0]?.name || "First Party";
    console.log(`Using role: ${role}`);

    const payload = {
      template_id: parseInt(DOCUSEAL_TEMPLATE_ID),
      submitters: [
        {
          name: name,
          email: email,
          role: role,  // Use the role from the template
          values: {
  "Full Name": name,
        "Email Address": email,
        "Phone Number": phone,
        // Policy Information
        "Policy Type": option,
        "Policy Number": `POL-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        "Client ID": clientId,
        // Additional Details
        "Submission Date": new Date().toISOString().split('T')[0],
        "Status": "New",
        // Contact Information
        "Contact Email": email,
        "Contact Phone": phone,
        // "signed url": signedUrl,
        // "signed Doc url s3": signedDocUrl,
        // System Fields
        "Submission ID": clientId,
        "Reference Number": `REF-${Date.now()}`,
          }
        }
      ],
        metadata: {
    source: "Web Form",
    created_at: new Date().toISOString(),
    ip_address: "0.0.0.0", // You might want to pass the actual IP from the request
    user_agent: "Document Signing Web App" // You might want to pass the actual user agent
  }
    };

    console.log("Sending submission to DocuSeal...");
    const response = await makeDocuSealRequest('POST', '/api/submissions', payload);
    console.log("DocuSeal submission created successfully");
    
    const submitter = Array.isArray(response) ? response[0] : response.submitters?.[0];
    const submission = Array.isArray(response) ? { id: submitter.submission_id } : response;

    const signingLink = submitter?.embed_src || 
                      submitter?.embed_url || 
                      submitter?.url || 
                      response?.url || 
                      `${DOCUSEAL_API_URL}/s/${submitter?.slug}`;

    const docusealId = submission?.id || submitter?.submission_id || submitter?.id;

    if (!docusealId) {
      throw new Error("No submission ID returned from DocuSeal");
    }

    if (!signingLink) {
      throw new Error("No signing link returned from DocuSeal");
    }

    return {
      signingLink,
      docusealId,
      status: submission?.status || submitter?.status || 'pending'
    };

  } catch (error) {
    console.error("DocuSeal API error:", {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data
    });
    
    if (error.response?.data?.error?.includes('Unknown submitter role')) {
      throw new Error(`Role error: ${error.response.data.error}. Please check the template configuration in DocuSeal.`);
    }
    
    throw new Error(`DocuSeal API failed: ${error.message}`);
  }
};
/**
 * Verifies webhook signature from DocuSeal for security
 */
exports.verifyWebhookSignature = (payload, signature, secret) => {
  if (!secret || !signature) {
    console.warn("Webhook signature verification skipped - no secret or signature provided");
    return false;
  }

  try {
    const crypto = require('crypto');
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(payload))
      .digest('hex');

    // Ensure both signatures are the same length for timingSafeEqual
    if (signature.length !== expectedSignature.length) {
      return false;
    }

    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  } catch (error) {
    console.error("Webhook signature verification error:", error);
    return false;
  }
};

/**
 * Gets the current status of a DocuSeal submission
 */
exports.getSubmissionStatus = async (submissionId) => {
  if (!DOCUSEAL_API_KEY) {
    throw new Error("DocuSeal API key is required");
  }

  try {
    const response = await axios.get(`${DOCUSEAL_API_URL}/api/submissions/${submissionId}`, {
      headers: {
        'X-Auth-Token': DOCUSEAL_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    return response.data;
  } catch (error) {
    console.error("Error fetching submission status:", error.message);
    throw new Error(`Failed to fetch submission status: ${error.message}`);
  }
};

/**
 * Creates a DocuSeal submission using the email-specific endpoint
 */
exports.createSubmissionFromEmail = async ({ name, email, phone, option, clientId }) => {
  if (!DOCUSEAL_API_KEY || !DOCUSEAL_TEMPLATE_ID) {
    throw new Error("DocuSeal API key and template ID are required");
  }

  try {
    console.log("Creating DocuSeal submission from email...");

    const payload = {
      template_id: parseInt(DOCUSEAL_TEMPLATE_ID),
      emails: email, // For local DocuSeal, use emails field
      values: {
        name: name,
        email: email,
        phone: phone,
        policy_type: option,
        client_id: clientId
      }
    };

    const response = await axios.post(`${DOCUSEAL_API_URL}/api/submissions/emails`, payload, {
      headers: {
        'X-Auth-Token': DOCUSEAL_API_KEY,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    console.log("DocuSeal email submission response:", JSON.stringify(response.data, null, 2));

    const submission = response.data;
    const signingLink = submission.submitters?.[0]?.embed_url ||
      submission.submitters?.[0]?.url ||
      submission.url ||
      `${DOCUSEAL_API_URL}/d/${submission.id}`;

    const docusealId = submission.id || submission.submission_id;

    if (!docusealId || !signingLink) {
      throw new Error("Invalid response from DocuSeal email submission");
    }

    return {
      signingLink,
      docusealId,
      status: submission.status || 'pending'
    };

  } catch (error) {
    console.error("DocuSeal email submission error:", {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data
    });

    // Fallback to regular submission method
    console.log("Email submission failed, trying regular submission...");
    return exports.createEnvelope({ name, email, phone, option, clientId });
  }
};

/**
 * Retrieves signed documents from a DocuSeal submission
 */
exports.getSubmissionDocuments = async (submissionId) => {
  if (!DOCUSEAL_API_KEY) {
    throw new Error("DocuSeal API key is required");
  }

  try {
    const response = await axios.get(`${DOCUSEAL_API_URL}/api/submissions/${submissionId}/documents`, {
      headers: {
        'X-Auth-Token': DOCUSEAL_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    return response.data;
  } catch (error) {
    console.error("Error fetching submission documents:", error.message);
    throw new Error(`Failed to fetch submission documents: ${error.message}`);
  }
};

/**
 * Archives (soft deletes) a DocuSeal submission
 */
exports.archiveSubmission = async (submissionId) => {
  if (!DOCUSEAL_API_KEY) {
    throw new Error("DocuSeal API key is required");
  }

  try {
    const response = await axios.delete(`${DOCUSEAL_API_URL}/api/submissions/${submissionId}`, {
      headers: {
        'X-Auth-Token': DOCUSEAL_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    return response.data;
  } catch (error) {
    console.error("Error archiving submission:", error.message);
    throw new Error(`Failed to archive submission: ${error.message}`);
  }
};

/**
 * Lists all available templates in DocuSeal (for debugging)
 */
exports.listTemplates = async () => {
  if (!DOCUSEAL_API_KEY) {
    throw new Error("DocuSeal API key is required");
  }

  try {
    const response = await axios.get(`${DOCUSEAL_API_URL}/api/templates`, {
      headers: {
        'X-Auth-Token': DOCUSEAL_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    console.log("Available DocuSeal templates:", JSON.stringify(response.data, null, 2));
    return response.data;
  } catch (error) {
    console.error("Error fetching templates:", error.message);
    throw new Error(`Failed to fetch templates: ${error.message}`);
  }
};

/**
 * Gets details of a specific template (for debugging)
 */
exports.getTemplateDetails = async (templateId) => {
  if (!DOCUSEAL_API_KEY) {
    throw new Error("DocuSeal API key is required");
  }

  try {
    const response = await axios.get(`${DOCUSEAL_API_URL}/api/templates/${templateId}`, {
      headers: {
        'X-Auth-Token': DOCUSEAL_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    console.log(`Template ${templateId} details:`, JSON.stringify(response.data, null, 2));
    return response.data;
  } catch (error) {
    console.error(`Error fetching template ${templateId}:`, error.message);
    throw new Error(`Failed to fetch template ${templateId}: ${error.message}`);
  }
};