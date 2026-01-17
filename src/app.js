/**
 * Document Signing Chatbot API Server
 * 
 * This is the main Express.js application that provides:
 * - Chatbot conversation endpoints
 * - DocuSeal document creation integration
 * - Client management and analytics
 * - Webhook handling for document completion
 */

const express = require("express");
const cors = require("cors");
const path = require("path");
const logger = require("./middleware/logger");
const errorHandler = require("./middleware/errorHandler");
require("dotenv").config();

const app = express();

// ============================================================================
// MIDDLEWARE CONFIGURATION
// ============================================================================

/**
 * CORS Configuration - Allow cross-origin requests
 * This enables the chatbot widget to be embedded on any website
 */
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

/**
 * Body Parsing Middleware
 * - JSON parsing for API requests
 * - URL-encoded parsing for form submissions
 */
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * Custom Request Logging Middleware
 * Logs all incoming requests for debugging and monitoring
 */
app.use(logger);

/**
 * Static File Serving
 * Serve the chatbot widget files for easy embedding
 */
app.use('/widget', express.static(path.join(__dirname, '../chatbot-widget')));

/**
 * Serve standalone chatbot UI page
 */
app.get('/chatbot', (req, res) => {
  res.sendFile(path.join(__dirname, '../chatbot-ui.html'));
});

/**
 * Serve widget demo page
 */
app.get('/widget-demo', (req, res) => {
  res.sendFile(path.join(__dirname, '../chatbot-widget/demo.html'));
});

// ============================================================================
// API ROUTES
// ============================================================================

/**
 * Chatbot API Routes
 * Main API endpoints for chatbot functionality
 */
const chatbotRoutes = require("./routes/chatbot.routes");
app.use("/api/chatbot", chatbotRoutes);

/**
 * Admin Routes (Legacy support)
 * Redirect old client routes to new API structure
 */
app.use("/clients", (req, res, next) => {
  req.url = '/api/chatbot' + req.url;
  chatbotRoutes(req, res, next);
});

// ============================================================================
// UTILITY ENDPOINTS
// ============================================================================

/**
 * Health Check Endpoint
 * Used by load balancers and monitoring systems
 */
app.get("/health", (req, res) => {
  res.json({ 
    status: "OK", 
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || "1.0.0",
    environment: process.env.NODE_ENV || "development"
  });
});

/**
 * API Documentation Endpoint
 * Provides basic API information
 */
app.get("/api", (req, res) => {
  res.json({
    name: "Document Signing Chatbot API",
    version: "1.0.0",
    description: "API for managing document signing workflows through chatbot interactions",
    endpoints: {
      chatbot: "/api/chatbot",
      health: "/health",
      widget: "/widget"
    },
    documentation: "See README.md for detailed API documentation"
  });
});

/**
 * Standalone Chatbot UI Page
 * Full-page chatbot interface
 */
app.get("/chatbot", (req, res) => {
  res.sendFile(path.join(__dirname, '../chatbot-ui.html'));
});

/**
 * Widget Demo Page
 * Interactive demo showing widget integration
 */
app.get("/widget-demo", (req, res) => {
  res.sendFile(path.join(__dirname, '../chatbot-widget/demo.html'));
});

/**
 * Completion redirect page used by DocuSeal
 * Provides a friendly confirmation with the clientId
 */
app.get("/completion", (req, res) => {
  const clientId = req.query.clientId || 'unknown';
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Document Signed</title>
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 0;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: linear-gradient(135deg, #5ee7df 0%, #764ba2 100%);
          color: #0f172a;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
        }
        .card {
          background: #ffffff;
          max-width: 560px;
          width: 100%;
          border-radius: 18px;
          padding: 32px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.16);
          text-align: center;
        }
        .check {
          width: 80px;
          height: 80px;
          border-radius: 50%;
          margin: 0 auto 16px auto;
          display: grid;
          place-items: center;
          background: #ecfdf3;
          color: #16a34a;
          font-size: 44px;
          box-shadow: inset 0 0 0 6px rgba(22,163,74,0.08);
        }
        h1 {
          margin: 4px 0 8px 0;
          font-size: 28px;
          color: #0f172a;
        }
        p { margin: 8px 0; color: #475569; }
        .chip {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border-radius: 999px;
          background: #eef2ff;
          color: #4338ca;
          font-weight: 600;
          margin: 14px 0 18px 0;
          word-break: break-all;
        }
        .cta {
          display: flex;
          gap: 12px;
          justify-content: center;
          flex-wrap: wrap;
          margin-top: 12px;
        }
        .btn {
          padding: 12px 18px;
          border-radius: 10px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          text-decoration: none;
          font-weight: 600;
          box-shadow: 0 10px 20px rgba(102, 126, 234, 0.25);
        }
        .btn.secondary {
          background: #e2e8f0;
          color: #0f172a;
          box-shadow: none;
        }
        .btn:hover { transform: translateY(-1px); }
        .note {
          margin-top: 16px;
          font-size: 13px;
          color: #64748b;
        }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="check">✓</div>
        <h1>Thank you!</h1>
        <p>Your document has been completed successfully. Our executive will reach you soon.</p>
        <div class="chip">Client ID: ${clientId}</div>
        <div class="cta">
          <a class="btn" href="/chatbot">Reopen Chatbot</a>
          <a class="btn secondary" href="/">Back to Home</a>
        </div>
        <div class="note">
          If you were redirected here from DocuSeal, you can safely close this tab.
        </div>
      </div>
    </body>
    </html>
  `);
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

/**
 * 404 Handler
 * Handles requests to non-existent routes
 */
app.use((req, res) => {
  res.status(404).json({ 
    error: "Route not found",
    path: req.path,
    method: req.method,
    timestamp: new Date().toISOString()
  });
});

/**
 * Global Error Handler
 * Catches and handles all application errors
 */
app.use(errorHandler);

module.exports = app;
