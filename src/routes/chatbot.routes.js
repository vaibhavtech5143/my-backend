const express = require("express");
const router = express.Router();
const chatbotController = require("../controllers/chatbot.controller");

// Chatbot conversation endpoints
router.get("/start", chatbotController.startChat);
router.post("/collect", chatbotController.collectUserDetails);
router.post("/webhooks/docuseal", chatbotController.handleDocusealWebhook);
// Simple ping endpoint to verify DocuSeal can reach this server
router.get("/webhooks/docuseal/ping", (req, res) => {
  res.json({
    ok: true,
    message: "DocuSeal webhook endpoint is reachable",
    timestamp: new Date().toISOString()
  });
});
router.post("/message", chatbotController.handleMessage);
router.get("/status/:clientId", chatbotController.getClientStatus);

// Webhook testing and monitoring endpoints
router.post("/webhooks/simulate", chatbotController.simulateWebhook);
router.post("/webhooks/simulate-sequence", chatbotController.simulateWebhookSequence);
router.post("/webhooks/batch", chatbotController.processBatchWebhooks);
router.get("/webhooks/stats", chatbotController.getWebhookStats);

// Test endpoint for DocuSeal connection
router.get("/test-docuseal", chatbotController.testDocuSealConnection);

// Analytics endpoints
router.get("/analytics", chatbotController.getClientAnalytics);

// Client event endpoints
router.get("/events/:clientId", chatbotController.getClientEvents);
router.post("/events/:clientId", chatbotController.addClientEvent);

// Admin/Client management endpoints
router.get("/clients", chatbotController.getAllClients);
router.get("/clients/:id", chatbotController.getClientById);

module.exports = router;
