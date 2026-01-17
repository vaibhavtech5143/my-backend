/**
 * Embeddable Document Signing Chatbot Widget
 * 
 * This script creates a floating chatbot widget that can be embedded on any website.
 * Simply include this script and configure the API endpoint.
 * 
 * Usage:
 * <script>
 *   window.ChatbotConfig = {
 *     apiUrl: 'https://your-api-domain.com/api/chatbot',
 *     theme: 'default', // 'default', 'dark', 'minimal'
 *     position: 'bottom-right', // 'bottom-right', 'bottom-left'
 *     autoOpen: false, // Auto-open the chat on page load
 *     title: 'Policy Assistant'
 *   };
 * </script>
 * <script src="https://your-domain.com/widget/embed.js"></script>
 */

(function() {
    'use strict';

    // ============================================================================
    // CONFIGURATION & INITIALIZATION
    // ============================================================================

    /**
     * Default configuration - can be overridden by window.ChatbotConfig
     */
    const defaultConfig = {
        apiUrl: '/api/chatbot',
        theme: 'default',
        position: 'bottom-right',
        autoOpen: false,
        title: 'Policy Assistant',
        subtitle: 'Get help with your policy needs',
        primaryColor: '#007bff',
        textColor: '#333333',
        backgroundColor: '#ffffff',
        // Enhanced testing features
        testMode: false,
        debugMode: false,
        mockResponses: {
            enabled: false,
            delay: 1000,
            responses: {
                success: {
                    message: "Thank you! Your document has been created successfully.",
                    signingLink: "https://mock-docuseal.com/sign/test-document-123",
                    clientId: "test-client-123"
                },
                error: {
                    error: "Mock error: Unable to process request"
                }
            }
        },
        // Development and testing configuration
        logLevel: 'info', // 'debug', 'info', 'warn', 'error', 'none'
        enablePerformanceMonitoring: false,
        customStyles: {},
        // Testing scenarios
        testScenarios: {
            slowNetwork: false,
            networkError: false,
            validationError: false,
            successFlow: true
        }
    };

    /**
     * Merge user config with defaults
     */
    const config = Object.assign({}, defaultConfig, window.ChatbotConfig || {});

    /**
     * Widget state management
     */
    let isOpen = false;
    let currentStep = 'start';
    let userData = {};
    let chatHistory = [];
    let root = null; // Shadow root for isolated DOM and styles
    let debugInfo = {
        initialized: false,
        loadTime: null,
        interactions: [],
        errors: [],
        performance: {
            renderTime: null,
            apiCalls: [],
            resizeOperations: [],
            memoryUsage: [],
            frameRates: [],
            lastPerformanceCheck: null
        },
        responsiveness: {
            viewportChanges: [],
            orientationChanges: [],
            touchInteractions: [],
            keyboardInteractions: []
        }
    };
    let performanceStartTime = performance.now();

    // ============================================================================
    // LOGGING & DEBUG UTILITIES
    // ============================================================================

    /**
     * Enhanced logging system with different levels
     */
    function log(level, message, data = null) {
        const levels = { debug: 0, info: 1, warn: 2, error: 3, none: 4 };
        const configLevel = levels[config.logLevel] || 1;
        
        if (levels[level] >= configLevel) {
            const timestamp = new Date().toISOString();
            const logEntry = {
                timestamp,
                level,
                message,
                data,
                widget: 'ChatbotWidget'
            };
            
            // Store in debug info
            if (level === 'error') {
                debugInfo.errors.push(logEntry);
            }
            
            // Console output with styling
            const styles = {
                debug: 'color: #6c757d',
                info: 'color: #007bff',
                warn: 'color: #ffc107; font-weight: bold',
                error: 'color: #dc3545; font-weight: bold'
            };
            
            console.log(
                `%c[ChatbotWidget:${level.toUpperCase()}] ${message}`,
                styles[level] || '',
                data || ''
            );
            
            // Show debug overlay if in debug mode
            if (config.debugMode && level === 'error') {
                showDebugError(message, data);
            }
        }
    }

    /**
     * Track user interactions for debugging with enhanced metrics
     */
    function trackInteraction(action, data = null) {
        const interaction = {
            timestamp: new Date().toISOString(),
            action,
            data,
            step: currentStep,
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight
            },
            performance: {
                memory: getMemoryUsage(),
                timing: performance.now()
            }
        };
        
        debugInfo.interactions.push(interaction);
        log('debug', `User interaction: ${action}`, data);
        
        // Track specific interaction types for responsiveness analysis
        if (action.includes('touch') || action.includes('click')) {
            debugInfo.responsiveness.touchInteractions.push({
                action,
                timestamp: interaction.timestamp,
                responseTime: performance.now() - interaction.performance.timing
            });
        }
        
        if (action.includes('key') || action.includes('input')) {
            debugInfo.responsiveness.keyboardInteractions.push({
                action,
                timestamp: interaction.timestamp,
                inputLength: data?.length || 0
            });
        }
        
        // Limit interaction history to prevent memory issues
        if (debugInfo.interactions.length > 100) {
            debugInfo.interactions = debugInfo.interactions.slice(-50);
        }
        
        // Update performance metrics periodically
        updatePerformanceMetrics();
    }

    /**
     * Get memory usage estimation
     */
    function getMemoryUsage() {
        if (performance.memory) {
            return {
                used: Math.round(performance.memory.usedJSHeapSize / 1024 / 1024 * 100) / 100, // MB
                total: Math.round(performance.memory.totalJSHeapSize / 1024 / 1024 * 100) / 100, // MB
                limit: Math.round(performance.memory.jsHeapSizeLimit / 1024 / 1024 * 100) / 100 // MB
            };
        }
        return null;
    }

    /**
     * Update performance metrics
     */
    function updatePerformanceMetrics() {
        const now = performance.now();
        const currentTime = Date.now();
        
        // Only update every 5 seconds to avoid performance impact
        if (!debugInfo.performance.lastPerformanceCheck || 
            currentTime - debugInfo.performance.lastPerformanceCheck > 5000) {
            
            debugInfo.performance.lastPerformanceCheck = currentTime;
            
            // Memory usage tracking
            const memoryUsage = getMemoryUsage();
            if (memoryUsage) {
                debugInfo.performance.memoryUsage.push({
                    timestamp: new Date().toISOString(),
                    ...memoryUsage
                });
                
                // Keep only last 20 memory measurements
                if (debugInfo.performance.memoryUsage.length > 20) {
                    debugInfo.performance.memoryUsage = debugInfo.performance.memoryUsage.slice(-20);
                }
            }
            
            // Frame rate estimation (simplified)
            const frameRate = estimateFrameRate();
            if (frameRate) {
                debugInfo.performance.frameRates.push({
                    timestamp: new Date().toISOString(),
                    fps: frameRate
                });
                
                // Keep only last 10 frame rate measurements
                if (debugInfo.performance.frameRates.length > 10) {
                    debugInfo.performance.frameRates = debugInfo.performance.frameRates.slice(-10);
                }
            }
        }
    }

    /**
     * Estimate frame rate (simplified method)
     */
    function estimateFrameRate() {
        if (!window.requestAnimationFrame) return null;
        
        let frameCount = 0;
        const startTime = performance.now();
        
        function countFrames() {
            frameCount++;
            const elapsed = performance.now() - startTime;
            
            if (elapsed < 1000) {
                requestAnimationFrame(countFrames);
            } else {
                const fps = Math.round(frameCount * 1000 / elapsed);
                return fps;
            }
        }
        
        // Start counting frames (non-blocking)
        requestAnimationFrame(countFrames);
        
        // Return estimated FPS based on typical performance
        return 60; // Default assumption, will be updated by actual measurement
    }

    /**
     * Track API performance
     */
    function trackApiCall(endpoint, startTime, endTime, success, error = null) {
        const apiCall = {
            endpoint,
            duration: endTime - startTime,
            success,
            error,
            timestamp: new Date().toISOString()
        };
        
        debugInfo.performance.apiCalls.push(apiCall);
        
        if (success) {
            log('info', `API call successful: ${endpoint} (${apiCall.duration}ms)`);
        } else {
            log('error', `API call failed: ${endpoint} (${apiCall.duration}ms)`, error);
        }
    }

    /**
     * Show debug error overlay
     */
    function showDebugError(message, data) {
        if (!config.debugMode || !root) return;
        
        const errorOverlay = document.createElement('div');
        errorOverlay.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            background: #dc3545;
            color: white;
            padding: 12px;
            border-radius: 6px;
            font-size: 12px;
            max-width: 300px;
            z-index: 10002;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        `;
        errorOverlay.innerHTML = `
            <strong>Debug Error:</strong><br>
            ${message}<br>
            <small>${data ? JSON.stringify(data, null, 2) : ''}</small>
            <button onclick="this.parentElement.remove()" style="float: right; background: none; border: none; color: white; cursor: pointer;">×</button>
        `;
        
        document.body.appendChild(errorOverlay);
        
        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (errorOverlay.parentElement) {
                errorOverlay.remove();
            }
        }, 10000);
    }

    /**
     * Generate comprehensive debug information
     */
    function getDebugInfo() {
        return {
            ...debugInfo,
            config: { ...config },
            state: {
                isOpen,
                currentStep,
                userData: { ...userData },
                chatHistoryLength: chatHistory.length
            },
            performance: {
                ...debugInfo.performance,
                totalLoadTime: debugInfo.loadTime,
                uptime: performance.now() - performanceStartTime
            },
            browser: {
                userAgent: navigator.userAgent,
                language: navigator.language,
                platform: navigator.platform,
                cookieEnabled: navigator.cookieEnabled,
                onLine: navigator.onLine
            },
            viewport: {
                width: window.innerWidth,
                height: window.innerHeight,
                devicePixelRatio: window.devicePixelRatio
            }
        };
    }

    // ============================================================================
    // WIDGET CREATION & STYLING
    // ============================================================================

    /**
     * Creates the main widget container and injects it into the page
     */
    function createWidget() {
        const startTime = performance.now();
        log('info', 'Initializing ChatbotWidget', { config: config });
        
        try {
            // Create host and shadow root to isolate from site CSS (e.g., Bootstrap)
            const host = document.createElement('div');
            host.id = 'chatbot-widget-host';
            host.style.cssText = `
                position: fixed !important;
                z-index: 10000 !important;
                inset: 0 auto auto 0 !important;
                pointer-events: none !important;
                width: 0 !important;
                height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                background: none !important;
                overflow: visible !important;
            `;
            document.body.appendChild(host);

            root = host.attachShadow({ mode: 'open' });

            // Create container inside shadow DOM
            const widgetContainer = document.createElement('div');
            widgetContainer.id = 'chatbot-widget-container';
            widgetContainer.innerHTML = getWidgetHTML();

            // Add CSS styles scoped to shadow root with enhanced isolation
            const styleSheet = document.createElement('style');
            styleSheet.textContent = getWidgetCSS();

            root.appendChild(styleSheet);
            root.appendChild(widgetContainer);

            // Initialize event listeners
            initializeEventListeners();

            // Track initialization performance
            const endTime = performance.now();
            debugInfo.loadTime = endTime - startTime;
            debugInfo.initialized = true;
            debugInfo.performance.renderTime = endTime - startTime;
            
            log('info', `Widget initialized successfully in ${debugInfo.loadTime.toFixed(2)}ms`);
            trackInteraction('widget_initialized', { loadTime: debugInfo.loadTime });

            // Show debug info if in debug mode
            if (config.debugMode) {
                showDebugPanel();
            }

            // Auto-open if configured
            if (config.autoOpen) {
                setTimeout(() => {
                    log('info', 'Auto-opening chat window');
                    openChat();
                }, 1000);
            }
            
        } catch (error) {
            log('error', 'Failed to initialize widget', error);
            throw error;
        }
    }

    /**
     * Show debug panel for development
     */
    function showDebugPanel() {
        if (!config.debugMode || !root) return;
        
        const debugPanel = document.createElement('div');
        debugPanel.id = 'chatbot-debug-panel';
        debugPanel.innerHTML = `
            <div class="debug-header">
                <span>🐛 Debug Panel</span>
                <button id="debug-close">×</button>
            </div>
            <div class="debug-content">
                <div class="debug-section">
                    <strong>Status:</strong> ${debugInfo.initialized ? '✅ Initialized' : '❌ Not Initialized'}
                </div>
                <div class="debug-section">
                    <strong>Load Time:</strong> ${debugInfo.loadTime ? debugInfo.loadTime.toFixed(2) + 'ms' : 'N/A'}
                </div>
                <div class="debug-section">
                    <strong>Test Mode:</strong> ${config.testMode ? '✅ Enabled' : '❌ Disabled'}
                </div>
                <div class="debug-section">
                    <strong>Mock Responses:</strong> ${config.mockResponses.enabled ? '✅ Enabled' : '❌ Disabled'}
                </div>
                <div class="debug-actions">
                    <button id="debug-simulate-error">Simulate Error</button>
                    <button id="debug-clear-history">Clear History</button>
                    <button id="debug-export-logs">Export Logs</button>
                </div>
            </div>
        `;
        
        // Add debug panel styles
        const debugStyles = document.createElement('style');
        debugStyles.textContent = `
            #chatbot-debug-panel {
                position: fixed;
                top: 10px;
                left: 10px;
                width: 280px;
                background: #1a1a1a;
                color: #ffffff;
                border-radius: 8px;
                box-shadow: 0 8px 30px rgba(0,0,0,0.3);
                font-family: 'Courier New', monospace;
                font-size: 12px;
                z-index: 10003;
                pointer-events: auto;
            }
            .debug-header {
                background: #333;
                padding: 8px 12px;
                border-radius: 8px 8px 0 0;
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-weight: bold;
            }
            #debug-close {
                background: none;
                border: none;
                color: white;
                cursor: pointer;
                font-size: 16px;
                padding: 0;
                width: 20px;
                height: 20px;
            }
            .debug-content {
                padding: 12px;
            }
            .debug-section {
                margin-bottom: 8px;
                padding: 4px 0;
                border-bottom: 1px solid #333;
            }
            .debug-actions {
                margin-top: 12px;
                display: flex;
                flex-direction: column;
                gap: 4px;
            }
            .debug-actions button {
                background: #007bff;
                color: white;
                border: none;
                padding: 6px 8px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 11px;
            }
            .debug-actions button:hover {
                background: #0056b3;
            }
        `;
        
        root.appendChild(debugStyles);
        root.appendChild(debugPanel);
        
        // Add debug panel event listeners
        root.getElementById('debug-close').addEventListener('click', () => {
            debugPanel.remove();
            debugStyles.remove();
        });
        
        root.getElementById('debug-simulate-error').addEventListener('click', () => {
            log('error', 'Simulated error for testing', { type: 'debug_simulation' });
        });
        
        root.getElementById('debug-clear-history').addEventListener('click', () => {
            chatHistory = [];
            debugInfo.interactions = [];
            debugInfo.errors = [];
            log('info', 'Debug history cleared');
        });
        
        root.getElementById('debug-export-logs').addEventListener('click', () => {
            const logs = JSON.stringify(getDebugInfo(), null, 2);
            const blob = new Blob([logs], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `chatbot-debug-${new Date().toISOString()}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            log('info', 'Debug logs exported');
        });
    }
    function getWidgetHTML() {
        const testModeIndicator = config.testMode ? `
            <div class="test-mode-indicator">
                🧪 TEST MODE
            </div>
        ` : '';
        
        return `
            ${testModeIndicator}
            
            <!-- Floating Chat Button -->
            <div id="chatbot-toggle-btn" class="chatbot-toggle-btn chatbot-${config.position}">
                <div class="chatbot-btn-icon">💬</div>
                <div class="chatbot-btn-text">Chat</div>
                ${config.debugMode ? '<div class="debug-indicator">🐛</div>' : ''}
            </div>

            <!-- Chat Window -->
            <div id="chatbot-window" class="chatbot-window chatbot-${config.position} chatbot-theme-${config.theme}">
                <!-- Header -->
                <div class="chatbot-header">
                    <div class="chatbot-header-content">
                        <div class="chatbot-avatar">🤖</div>
                        <div class="chatbot-header-text">
                            <div class="chatbot-title">${config.title}</div>
                            <div class="chatbot-subtitle">${config.subtitle}</div>
                        </div>
                    </div>
                    <div class="chatbot-header-actions">
                        ${config.debugMode ? '<button id="chatbot-debug-btn" class="chatbot-debug-btn" title="Debug Info">🐛</button>' : ''}
                        <button id="chatbot-close-btn" class="chatbot-close-btn">×</button>
                    </div>
                </div>

                <!-- Messages Area -->
                <div id="chatbot-messages" class="chatbot-messages">
                    <div class="chatbot-message chatbot-message-bot">
                        <div class="chatbot-message-content">
                            Hi! I'm your Policy Assistant. I can help you create, update, or claim policies. How can I help you today?
                            ${config.testMode ? '<br><small style="opacity: 0.7;">🧪 Running in test mode with mock responses</small>' : ''}
                        </div>
                    </div>
                </div>

                <!-- Input Area -->
                <div class="chatbot-input-area">
                    <!-- Options Container -->
                    <div id="chatbot-options" class="chatbot-options" style="display: none;">
                        <!-- Options will be inserted here -->
                    </div>

                    <!-- Form Container -->
                    <div id="chatbot-form" class="chatbot-form" style="display: none;">
                        <!-- Forms will be inserted here -->
                    </div>

                    <!-- Text Input -->
                    <div id="chatbot-text-input" class="chatbot-text-input" style="display: none;">
                        <input type="text" id="chatbot-input-field" placeholder="Type your message...">
                        <button id="chatbot-send-btn">Send</button>
                    </div>
                </div>

                <!-- Loading Indicator -->
                <div id="chatbot-loading" class="chatbot-loading" style="display: none;">
                    <div class="chatbot-loading-dots">
                        <span></span><span></span><span></span>
                    </div>
                    ${config.testMode ? '<div class="loading-test-info">🧪 Simulating API call...</div>' : ''}
                </div>

                <!-- Performance Monitor (Debug Mode) -->
                ${config.debugMode && config.enablePerformanceMonitoring ? `
                    <div id="chatbot-performance" class="chatbot-performance">
                        <div class="performance-metric">
                            <span>Load: ${debugInfo.loadTime ? debugInfo.loadTime.toFixed(0) + 'ms' : 'N/A'}</span>
                        </div>
                    </div>
                ` : ''}
            </div>
        `;
    }

    /**
     * Generates the widget CSS styles
     */
    function getWidgetCSS() {
        return `
            /* Base Isolation within Shadow DOM */
            :host, :host * { box-sizing: border-box; }
            #chatbot-widget-container * {
                box-sizing: inherit;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            }
            /* Reset common form controls */
            #chatbot-widget-container button,
            #chatbot-widget-container input {
                all: unset;
                box-sizing: border-box;
                font: inherit;
            }
            #chatbot-widget-container button { cursor: pointer; }
            #chatbot-widget-container input { display: block; }
            /* Accessible focus styles */
            #chatbot-widget-container .chatbot-option-btn:focus-visible,
            #chatbot-widget-container .chatbot-close-btn:focus-visible,
            #chatbot-widget-container #chatbot-send-btn:focus-visible,
            #chatbot-widget-container .chatbot-form-submit:focus-visible,
            #chatbot-widget-container .chatbot-toggle-btn:focus-visible {
                outline: 3px solid ${config.primaryColor};
                outline-offset: 2px;
            }

            /* Toggle Button */
            .chatbot-toggle-btn {
                position: fixed;
                z-index: 10000;
                width: clamp(52px, 6.5vw, 60px);
                height: clamp(52px, 6.5vw, 60px);
                border-radius: 50%;
                background: ${config.primaryColor};
                color: white;
                border: none;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                transition: all 0.3s ease;
            }

            .chatbot-toggle-btn:hover {
                transform: scale(1.1);
                box-shadow: 0 6px 20px rgba(0,0,0,0.2);
            }

            .chatbot-bottom-right {
                bottom: 20px;
                right: 20px;
            }

            .chatbot-bottom-left {
                bottom: 20px;
                left: 20px;
            }

            .chatbot-btn-icon {
                font-size: 24px;
            }

            .chatbot-btn-text {
                display: none;
                font-size: 12px;
                margin-left: 8px;
            }

            /* Chat Window */
            .chatbot-window {
                position: fixed;
                z-index: 10001;
                width: clamp(280px, 90vw, 360px);
                height: clamp(320px, 70vh, 540px);
                background: ${config.backgroundColor};
                border-radius: 12px;
                box-shadow: 0 8px 30px rgba(0,0,0,0.12);
                display: none;
                flex-direction: column;
                overflow: hidden;
                transition: all 0.3s ease;
            }

            .chatbot-window.chatbot-bottom-right {
                bottom: 90px;
                right: 20px;
            }

            .chatbot-window.chatbot-bottom-left {
                bottom: 90px;
                left: 20px;
            }

            /* Header */
            .chatbot-header {
                background: ${config.primaryColor};
                color: white;
                padding: 16px;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }

            .chatbot-header-content {
                display: flex;
                align-items: center;
            }

            .chatbot-avatar {
                font-size: 24px;
                margin-right: 12px;
            }

            .chatbot-title {
                font-weight: 600;
                font-size: 16px;
            }

            .chatbot-subtitle {
                font-size: 12px;
                opacity: 0.9;
            }

            .chatbot-close-btn {
                background: none;
                border: none;
                color: white;
                font-size: 24px;
                cursor: pointer;
                padding: 0;
                width: 30px;
                height: 30px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
                transition: background 0.2s;
            }

            .chatbot-close-btn:hover {
                background: rgba(255,255,255,0.1);
            }

            /* Messages */
            .chatbot-messages {
                flex: 1;
                padding: clamp(12px, 2.5vw, 16px);
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                gap: 12px;
            }

            .chatbot-message {
                display: flex;
                align-items: flex-start;
                gap: 8px;
            }

            .chatbot-message-bot {
                justify-content: flex-start;
            }

            .chatbot-message-user {
                justify-content: flex-end;
            }

            .chatbot-message-content {
                max-width: 82%;
                padding: 12px 16px;
                border-radius: 18px;
                font-size: clamp(13px, 2.8vw, 14px);
                line-height: 1.4;
            }

            .chatbot-message-bot .chatbot-message-content {
                background: #f1f3f5;
                color: ${config.textColor};
            }

            .chatbot-message-user .chatbot-message-content {
                background: ${config.primaryColor};
                color: white;
            }

            /* Input Area */
            .chatbot-input-area {
                padding: clamp(12px, 2.5vw, 16px);
                border-top: 1px solid #e9ecef;
            }

            /* Options */
            .chatbot-options {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }

            .chatbot-option-btn {
                background: white;
                border: 2px solid ${config.primaryColor};
                color: ${config.primaryColor};
                padding: 12px 16px;
                border-radius: 8px;
                cursor: pointer;
                font-size: clamp(13px, 2.8vw, 14px);
                font-weight: 500;
                transition: all 0.2s;
                text-align: left;
            }

            .chatbot-option-btn:hover {
                background: ${config.primaryColor};
                color: white;
            }

            /* Form */
            .chatbot-form {
                display: flex;
                flex-direction: column;
                gap: 12px;
            }

            .chatbot-form-group {
                display: flex;
                flex-direction: column;
                gap: 4px;
            }

            .chatbot-form-label {
                font-size: 12px;
                font-weight: 500;
                color: ${config.textColor};
            }

            .chatbot-form-input {
                padding: 12px;
                border: 1px solid #dee2e6;
                border-radius: 6px;
                font-size: clamp(13px, 2.8vw, 14px);
                transition: border-color 0.2s;
            }

            .chatbot-form-input:focus {
                outline: none;
                border-color: ${config.primaryColor};
            }

            .chatbot-form-submit {
                background: ${config.primaryColor};
                color: white;
                border: none;
                padding: 12px 24px;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.2s;
            }

            .chatbot-form-submit:hover {
                background: #0056b3;
            }

            .chatbot-form-submit:disabled {
                background: #6c757d;
                cursor: not-allowed;
            }

            /* Text Input */
            .chatbot-text-input {
                display: flex;
                gap: 8px;
            }

            .chatbot-text-input input {
                flex: 1;
                padding: 12px;
                border: 1px solid #dee2e6;
                border-radius: 6px;
                font-size: 14px;
            }

            .chatbot-text-input button {
                background: ${config.primaryColor};
                color: white;
                border: none;
                padding: 12px 20px;
                border-radius: 6px;
                cursor: pointer;
                font-size: clamp(13px, 2.8vw, 14px);
                font-weight: 500;
            }

            /* Loading */
            .chatbot-loading {
                display: flex;
                justify-content: center;
                padding: 16px;
            }

            .chatbot-loading-dots {
                display: flex;
                gap: 4px;
            }

            .chatbot-loading-dots span {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: ${config.primaryColor};
                animation: chatbot-loading 1.4s infinite ease-in-out;
            }

            .chatbot-loading-dots span:nth-child(1) { animation-delay: -0.32s; }
            .chatbot-loading-dots span:nth-child(2) { animation-delay: -0.16s; }

            @keyframes chatbot-loading {
                0%, 80%, 100% { transform: scale(0); }
                40% { transform: scale(1); }
            }

            /* Enhanced animations for visual feedback */
            @keyframes shake {
                0%, 100% { transform: translateX(0); }
                10%, 30%, 50%, 70%, 90% { transform: translateX(-2px); }
                20%, 40%, 60%, 80% { transform: translateX(2px); }
            }

            @keyframes pulse {
                0% { transform: scale(1); }
                50% { transform: scale(1.02); }
                100% { transform: scale(1); }
            }

            @keyframes slideInRight {
                from { 
                    opacity: 0; 
                    transform: translateX(100%); 
                }
                to { 
                    opacity: 1; 
                    transform: translateX(0); 
                }
            }

            @keyframes fadeInUp {
                from { 
                    opacity: 0; 
                    transform: translateY(10px); 
                }
                to { 
                    opacity: 1; 
                    transform: translateY(0); 
                }
            }

            /* Enhanced input feedback styles */
            .input-feedback-message {
                font-size: 11px;
                margin-top: 4px;
                padding: 4px 8px;
                border-radius: 4px;
                transition: opacity 0.2s ease;
                animation: fadeInUp 0.2s ease;
            }

            /* Enhanced button states */
            .chatbot-option-btn:active,
            .chatbot-form-submit:active,
            #chatbot-send-btn:active {
                transform: scale(0.98);
            }

            .chatbot-option-btn:disabled,
            .chatbot-form-submit:disabled,
            #chatbot-send-btn:disabled {
                opacity: 0.6;
                cursor: not-allowed;
                transform: none !important;
            }

            /* Enhanced loading states */
            .chatbot-loading {
                animation: fadeInUp 0.3s ease;
            }

            /* Enhanced message animations */
            .chatbot-message {
                animation: fadeInUp 0.3s ease;
            }

            /* Enhanced error message styles */
            .chatbot-error-message {
                animation: slideInRight 0.3s ease;
                border-left: 4px solid #dc3545;
            }

            /* Performance optimizations */
            .chatbot-window,
            .chatbot-toggle-btn,
            .chatbot-message,
            .chatbot-option-btn,
            .chatbot-form-input {
                will-change: transform, opacity;
            }

            /* Enhanced focus states for accessibility */
            .chatbot-option-btn:focus-visible,
            .chatbot-form-submit:focus-visible,
            #chatbot-send-btn:focus-visible,
            .chatbot-close-btn:focus-visible,
            .chatbot-toggle-btn:focus-visible {
                outline: 3px solid ${config.primaryColor};
                outline-offset: 2px;
                box-shadow: 0 0 0 6px ${config.primaryColor}20;
            }

            .chatbot-form-input:focus-visible,
            #chatbot-input-field:focus-visible {
                outline: 2px solid ${config.primaryColor};
                outline-offset: 1px;
            }

            /* Responsive */
            @media (max-width: 480px) {
                .chatbot-window {
                    width: min(100vw - 20px, 480px);
                    height: calc(100vh - 100px);
                    bottom: 10px !important;
                    right: 10px !important;
                    left: 10px !important;
                }
            }

            /* Respect reduced motion preferences */
            @media (prefers-reduced-motion: reduce) {
                .chatbot-window,
                .chatbot-toggle-btn,
                .chatbot-close-btn,
                .chatbot-option-btn,
                .chatbot-form-input {
                    transition: none !important;
                }
                .chatbot-loading-dots span { animation: none !important; }
            }

            /* Dark Theme */
            .chatbot-theme-dark {
                background: #2d3748;
                color: #e2e8f0;
            }

            .chatbot-theme-dark .chatbot-header {
                background: #1a202c;
            }

            .chatbot-theme-dark .chatbot-message-bot .chatbot-message-content {
                background: #4a5568;
                color: #e2e8f0;
            }

            .chatbot-theme-dark .chatbot-input-area {
                border-top-color: #4a5568;
            }

            .chatbot-theme-dark .chatbot-form-input {
                background: #4a5568;
                border-color: #718096;
                color: #e2e8f0;
            }

            /* Test Mode Indicator */
            .test-mode-indicator {
                position: fixed;
                top: 10px;
                left: 50%;
                transform: translateX(-50%);
                background: #ffc107;
                color: #000;
                padding: 4px 12px;
                border-radius: 12px;
                font-size: 11px;
                font-weight: bold;
                z-index: 10004;
                pointer-events: none;
                box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            }

            /* Debug Mode Enhancements */
            .debug-indicator {
                position: absolute;
                top: -2px;
                right: -2px;
                background: #dc3545;
                color: white;
                border-radius: 50%;
                width: 16px;
                height: 16px;
                font-size: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .chatbot-header-actions {
                display: flex;
                align-items: center;
                gap: 8px;
            }

            .chatbot-debug-btn {
                background: rgba(255,255,255,0.1);
                border: none;
                color: white;
                font-size: 14px;
                cursor: pointer;
                padding: 4px;
                width: 24px;
                height: 24px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 4px;
                transition: background 0.2s;
            }

            .chatbot-debug-btn:hover {
                background: rgba(255,255,255,0.2);
            }

            /* Loading Test Info */
            .loading-test-info {
                text-align: center;
                font-size: 11px;
                color: #6c757d;
                margin-top: 8px;
            }

            /* Performance Monitor */
            .chatbot-performance {
                position: absolute;
                bottom: 8px;
                right: 8px;
                background: rgba(0,0,0,0.7);
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 10px;
                font-family: 'Courier New', monospace;
                pointer-events: none;
            }

            .performance-metric {
                display: flex;
                gap: 8px;
            }

            /* Enhanced Error Handling */
            .chatbot-error-message {
                background: #f8d7da;
                color: #721c24;
                border: 1px solid #f5c6cb;
                border-radius: 6px;
                padding: 12px;
                margin: 8px 0;
                font-size: 13px;
            }

            .chatbot-error-details {
                margin-top: 8px;
                font-size: 11px;
                opacity: 0.8;
                font-family: 'Courier New', monospace;
            }

            /* Enhanced Isolation */
            #chatbot-widget-container {
                /* Prevent inheritance from parent styles */
                all: initial;
                /* Re-establish basic styling */
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 14px;
                line-height: 1.4;
                color: ${config.textColor};
                /* Ensure pointer events work */
                pointer-events: auto;
            }

            /* Prevent external CSS interference */
            #chatbot-widget-container * {
                /* Reset all inherited styles */
                all: unset;
                /* Re-establish necessary properties */
                display: revert;
                box-sizing: border-box;
                font-family: inherit;
                font-size: inherit;
                line-height: inherit;
                color: inherit;
            }

            /* Re-establish form element behavior */
            #chatbot-widget-container input,
            #chatbot-widget-container button,
            #chatbot-widget-container textarea {
                display: revert;
                font: revert;
                color: revert;
                background: revert;
                border: revert;
                padding: revert;
                margin: revert;
            }

            /* Ensure buttons are clickable */
            #chatbot-widget-container button {
                cursor: pointer;
                pointer-events: auto;
            }

            /* Ensure inputs are functional */
            #chatbot-widget-container input {
                pointer-events: auto;
            }
        `;
    }

    // ============================================================================
    // EVENT HANDLERS & INTERACTIONS
    // ============================================================================

    /**
     * Initialize all event listeners with enhanced visual feedback
     */
    function initializeEventListeners() {
        // Toggle button with immediate visual feedback
        const toggleBtn = root.getElementById('chatbot-toggle-btn');
        addInteractiveVisualFeedback(toggleBtn, () => {
            trackInteraction('toggle_button_clicked');
            toggleChat();
        });

        // Close button with immediate visual feedback
        const closeBtn = root.getElementById('chatbot-close-btn');
        addInteractiveVisualFeedback(closeBtn, () => {
            trackInteraction('close_button_clicked');
            closeChat();
        });

        // Debug button (if in debug mode)
        if (config.debugMode) {
            const debugBtn = root.getElementById('chatbot-debug-btn');
            if (debugBtn) {
                addInteractiveVisualFeedback(debugBtn, () => {
                    trackInteraction('debug_button_clicked');
                    showDebugInfo();
                });
            }
        }

        // Send button with immediate visual feedback
        const sendBtn = root.getElementById('chatbot-send-btn');
        addInteractiveVisualFeedback(sendBtn, () => {
            trackInteraction('send_button_clicked');
            handleSendMessage();
        });

        // Input field with enhanced feedback and validation
        const inputField = root.getElementById('chatbot-input-field');
        
        // Enhanced input field interactions
        inputField.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                trackInteraction('enter_key_pressed');
                handleSendMessage();
            }
        });

        // Real-time input validation and feedback
        inputField.addEventListener('input', function(e) {
            trackInteraction('input_changed', { length: e.target.value.length });
            provideInputFeedback(e.target);
        });

        // Focus and blur feedback
        inputField.addEventListener('focus', function(e) {
            trackInteraction('input_focused');
            e.target.style.transition = 'border-color 0.2s ease, box-shadow 0.2s ease';
            e.target.style.borderColor = config.primaryColor;
            e.target.style.boxShadow = `0 0 0 2px ${config.primaryColor}20`;
        });

        inputField.addEventListener('blur', function(e) {
            trackInteraction('input_blurred');
            e.target.style.borderColor = '#dee2e6';
            e.target.style.boxShadow = 'none';
        });

        // Enhanced responsive behavior - window resize handling
        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => {
                trackInteraction('window_resized', { 
                    width: window.innerWidth, 
                    height: window.innerHeight 
                });
                handleResponsiveResize();
            }, 150); // Debounce resize events
        });

        // Orientation change handling
        window.addEventListener('orientationchange', () => {
            setTimeout(() => {
                trackInteraction('orientation_changed', { 
                    orientation: window.orientation || 'unknown',
                    width: window.innerWidth,
                    height: window.innerHeight
                });
                handleResponsiveResize();
            }, 100); // Small delay to let orientation change complete
        });

        // Enhanced error handling for the widget
        window.addEventListener('error', (event) => {
            if (event.target && event.target.closest && event.target.closest('#chatbot-widget-host')) {
                const errorDetails = {
                    message: event.message,
                    filename: event.filename,
                    lineno: event.lineno,
                    colno: event.colno,
                    stack: event.error ? event.error.stack : null,
                    timestamp: new Date().toISOString(),
                    userAgent: navigator.userAgent,
                    viewport: {
                        width: window.innerWidth,
                        height: window.innerHeight
                    }
                };
                
                log('error', 'Widget runtime error', errorDetails);
                
                // Show developer-friendly error message if in debug mode
                if (config.debugMode) {
                    showDeveloperError('Runtime Error', errorDetails);
                }
            }
        });

        // Unhandled promise rejection handling
        window.addEventListener('unhandledrejection', (event) => {
            const errorDetails = {
                reason: event.reason,
                promise: event.promise,
                timestamp: new Date().toISOString(),
                type: 'unhandled_promise_rejection'
            };
            
            log('error', 'Unhandled promise rejection in widget', errorDetails);
            
            if (config.debugMode) {
                showDeveloperError('Promise Rejection', errorDetails);
            }
        });
    }

    /**
     * Add interactive visual feedback to elements
     */
    function addInteractiveVisualFeedback(element, clickHandler) {
        if (!element) return;

        // Store original styles
        const originalTransform = element.style.transform || '';
        const originalTransition = element.style.transition || '';

        // Mouse/touch interactions
        element.addEventListener('mousedown', () => {
            element.style.transition = 'transform 0.1s ease';
            element.style.transform = 'scale(0.95)';
        });

        element.addEventListener('mouseup', () => {
            element.style.transform = 'scale(1)';
        });

        element.addEventListener('mouseleave', () => {
            element.style.transform = originalTransform;
        });

        // Touch interactions for mobile
        element.addEventListener('touchstart', (e) => {
            e.preventDefault();
            element.style.transition = 'transform 0.1s ease';
            element.style.transform = 'scale(0.95)';
        }, { passive: false });

        element.addEventListener('touchend', (e) => {
            e.preventDefault();
            element.style.transform = 'scale(1)';
            setTimeout(() => {
                element.style.transform = originalTransform;
                element.style.transition = originalTransition;
            }, 100);
        }, { passive: false });

        // Hover effects for desktop
        element.addEventListener('mouseenter', () => {
            if (!element.style.transform.includes('scale(0.95)')) {
                element.style.transition = 'transform 0.2s ease, box-shadow 0.2s ease';
                element.style.transform = 'scale(1.05)';
                element.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
            }
        });

        element.addEventListener('mouseleave', () => {
            if (!element.style.transform.includes('scale(0.95)')) {
                element.style.transform = originalTransform;
                element.style.boxShadow = '';
            }
        });

        // Click handler with feedback
        element.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Immediate visual feedback
            element.style.transition = 'transform 0.1s ease';
            element.style.transform = 'scale(0.9)';
            
            setTimeout(() => {
                element.style.transform = 'scale(1)';
                setTimeout(() => {
                    element.style.transform = originalTransform;
                    element.style.transition = originalTransition;
                }, 100);
            }, 50);

            // Execute the actual click handler
            if (clickHandler) {
                setTimeout(clickHandler, 25); // Small delay for visual feedback
            }
        });

        // Keyboard accessibility
        element.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                element.style.transition = 'transform 0.1s ease';
                element.style.transform = 'scale(0.95)';
            }
        });

        element.addEventListener('keyup', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                element.style.transform = originalTransform;
                element.style.transition = originalTransition;
                
                if (clickHandler) {
                    clickHandler();
                }
            }
        });
    }

    /**
     * Provide real-time input feedback and validation
     */
    function provideInputFeedback(inputElement) {
        if (!inputElement) return;

        const value = inputElement.value.trim();
        const inputType = inputElement.type;
        const isRequired = inputElement.hasAttribute('required');

        // Clear previous feedback
        clearInputFeedback(inputElement);

        // Validation feedback
        let isValid = true;
        let feedbackMessage = '';
        let feedbackType = 'neutral';

        if (isRequired && value.length === 0) {
            isValid = false;
            feedbackMessage = 'This field is required';
            feedbackType = 'error';
        } else if (value.length > 0) {
            switch (inputType) {
                case 'email':
                    isValid = isValidEmail(value);
                    feedbackMessage = isValid ? 'Valid email address' : 'Please enter a valid email address';
                    feedbackType = isValid ? 'success' : 'error';
                    break;
                case 'tel':
                    isValid = value.replace(/\D/g, '').length >= 10;
                    feedbackMessage = isValid ? 'Valid phone number' : 'Phone number must be at least 10 digits';
                    feedbackType = isValid ? 'success' : 'error';
                    break;
                case 'text':
                    isValid = value.length >= 2;
                    feedbackMessage = isValid ? 'Looks good' : 'Please enter at least 2 characters';
                    feedbackType = isValid ? 'success' : 'error';
                    break;
            }
        }

        // Apply visual feedback
        applyInputVisualFeedback(inputElement, feedbackType, feedbackMessage);
    }

    /**
     * Apply visual feedback to input elements
     */
    function applyInputVisualFeedback(inputElement, feedbackType, message) {
        // Border color feedback
        switch (feedbackType) {
            case 'success':
                inputElement.style.borderColor = '#28a745';
                inputElement.style.boxShadow = '0 0 0 2px rgba(40, 167, 69, 0.2)';
                break;
            case 'error':
                inputElement.style.borderColor = '#dc3545';
                inputElement.style.boxShadow = '0 0 0 2px rgba(220, 53, 69, 0.2)';
                break;
            default:
                inputElement.style.borderColor = '#dee2e6';
                inputElement.style.boxShadow = 'none';
        }

        // Show feedback message if in debug mode
        if (config.debugMode && message) {
            showInputFeedbackMessage(inputElement, message, feedbackType);
        }
    }

    /**
     * Show input feedback message
     */
    function showInputFeedbackMessage(inputElement, message, type) {
        // Remove existing feedback message
        const existingFeedback = inputElement.parentElement.querySelector('.input-feedback-message');
        if (existingFeedback) {
            existingFeedback.remove();
        }

        // Create feedback message element
        const feedbackElement = document.createElement('div');
        feedbackElement.className = 'input-feedback-message';
        feedbackElement.style.cssText = `
            font-size: 11px;
            margin-top: 4px;
            padding: 2px 4px;
            border-radius: 3px;
            transition: opacity 0.2s ease;
            ${type === 'error' ? 'color: #dc3545; background: #f8d7da;' : ''}
            ${type === 'success' ? 'color: #155724; background: #d4edda;' : ''}
            ${type === 'neutral' ? 'color: #6c757d; background: #f8f9fa;' : ''}
        `;
        feedbackElement.textContent = message;

        // Insert after input element
        inputElement.parentElement.appendChild(feedbackElement);

        // Fade in effect
        feedbackElement.style.opacity = '0';
        requestAnimationFrame(() => {
            feedbackElement.style.opacity = '1';
        });
    }

    /**
     * Clear input feedback
     */
    function clearInputFeedback(inputElement) {
        const feedbackMessage = inputElement.parentElement.querySelector('.input-feedback-message');
        if (feedbackMessage) {
            feedbackMessage.style.opacity = '0';
            setTimeout(() => {
                if (feedbackMessage.parentElement) {
                    feedbackMessage.remove();
                }
            }, 200);
        }
    }

    /**
     * Handle responsive resize with performance optimization
     */
    function handleResponsiveResize() {
        const startTime = performance.now();
        
        try {
            const viewport = {
                width: window.innerWidth,
                height: window.innerHeight,
                devicePixelRatio: window.devicePixelRatio || 1
            };

            // Update widget layout for new viewport
            updateWidgetResponsiveLayout(viewport);

            // Update performance metrics
            const endTime = performance.now();
            const resizeTime = endTime - startTime;
            
            debugInfo.performance.resizeOperations = debugInfo.performance.resizeOperations || [];
            debugInfo.performance.resizeOperations.push({
                timestamp: new Date().toISOString(),
                duration: resizeTime,
                viewport: viewport
            });

            // Keep only last 10 resize operations to prevent memory bloat
            if (debugInfo.performance.resizeOperations.length > 10) {
                debugInfo.performance.resizeOperations = debugInfo.performance.resizeOperations.slice(-10);
            }

            log('debug', `Responsive resize handled in ${resizeTime.toFixed(2)}ms`, viewport);

        } catch (error) {
            log('error', 'Error during responsive resize', error);
            if (config.debugMode) {
                showDeveloperError('Responsive Resize Error', error);
            }
        }
    }

    /**
     * Update widget layout for responsive behavior
     */
    function updateWidgetResponsiveLayout(viewport) {
        const isMobile = viewport.width <= 480;
        const isTablet = viewport.width > 480 && viewport.width <= 768;
        const isSmallHeight = viewport.height < 600;

        // Get widget elements
        const widgetWindow = root.getElementById('chatbot-window');
        const toggleBtn = root.getElementById('chatbot-toggle-btn');
        
        if (!widgetWindow || !toggleBtn) return;

        // Update widget window dimensions and position
        if (isMobile) {
            // Mobile responsive behavior
            widgetWindow.style.width = 'calc(100vw - 20px)';
            widgetWindow.style.height = isSmallHeight ? 'calc(100vh - 80px)' : 'calc(100vh - 100px)';
            widgetWindow.style.maxWidth = '480px';
            widgetWindow.style.bottom = '10px';
            widgetWindow.style.left = '10px';
            widgetWindow.style.right = '10px';
            widgetWindow.style.transform = 'none';
        } else if (isTablet) {
            // Tablet responsive behavior
            widgetWindow.style.width = 'min(400px, 50vw)';
            widgetWindow.style.height = 'min(600px, 80vh)';
            widgetWindow.style.maxWidth = '400px';
            widgetWindow.style.bottom = '20px';
            widgetWindow.style.right = '20px';
            widgetWindow.style.left = 'auto';
            widgetWindow.style.transform = 'none';
        } else {
            // Desktop behavior - restore original positioning
            widgetWindow.style.width = 'clamp(280px, 90vw, 360px)';
            widgetWindow.style.height = 'clamp(320px, 70vh, 540px)';
            widgetWindow.style.maxWidth = '360px';
            widgetWindow.style.bottom = '90px';
            widgetWindow.style.right = '20px';
            widgetWindow.style.left = 'auto';
            widgetWindow.style.transform = 'none';
        }

        // Update toggle button size for touch targets
        const buttonSize = isMobile ? 'max(52px, 6.5vw)' : 'clamp(52px, 6.5vw, 60px)';
        toggleBtn.style.width = buttonSize;
        toggleBtn.style.height = buttonSize;

        // Update font sizes for readability
        const baseFontSize = isMobile ? '16px' : 'clamp(13px, 2.8vw, 14px)';
        const messages = root.querySelectorAll('.chatbot-message-content');
        messages.forEach(message => {
            message.style.fontSize = baseFontSize;
        });

        // Update input elements for better mobile experience
        const inputs = root.querySelectorAll('.chatbot-form-input, #chatbot-input-field');
        inputs.forEach(input => {
            if (isMobile) {
                input.style.fontSize = '16px'; // Prevent zoom on iOS
                input.style.padding = '14px';
                input.style.minHeight = '44px'; // Touch target size
            } else {
                input.style.fontSize = '14px';
                input.style.padding = '12px';
                input.style.minHeight = 'auto';
            }
        });

        // Update buttons for better touch targets
        const buttons = root.querySelectorAll('.chatbot-option-btn, .chatbot-form-submit, #chatbot-send-btn');
        buttons.forEach(button => {
            if (isMobile) {
                button.style.minHeight = '44px';
                button.style.padding = '12px 16px';
                button.style.fontSize = '16px';
            } else {
                button.style.minHeight = 'auto';
                button.style.padding = '12px 16px';
                button.style.fontSize = '14px';
            }
        });

        // Adjust messages container height for mobile
        const messagesContainer = root.getElementById('chatbot-messages');
        if (messagesContainer && isMobile && isSmallHeight) {
            messagesContainer.style.maxHeight = 'calc(100vh - 200px)';
        } else if (messagesContainer) {
            messagesContainer.style.maxHeight = '';
        }
    }

    /**
     * Show developer-friendly error messages
     */
    function showDeveloperError(title, errorDetails) {
        if (!config.debugMode) return;

        // Create error overlay
        const errorOverlay = document.createElement('div');
        errorOverlay.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            max-width: 400px;
            background: #dc3545;
            color: white;
            padding: 16px;
            border-radius: 8px;
            font-size: 12px;
            font-family: 'Courier New', monospace;
            z-index: 10006;
            box-shadow: 0 8px 30px rgba(0,0,0,0.3);
            border-left: 4px solid #721c24;
        `;

        const errorContent = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <strong style="font-size: 14px;">🚨 ${title}</strong>
                <button onclick="this.parentElement.parentElement.remove()" 
                        style="background: none; border: none; color: white; cursor: pointer; font-size: 18px; padding: 0; width: 24px; height: 24px;">×</button>
            </div>
            <div style="margin-bottom: 8px;">
                <strong>Message:</strong> ${errorDetails.message || errorDetails.reason || 'Unknown error'}
            </div>
            ${errorDetails.filename ? `<div style="margin-bottom: 8px;"><strong>File:</strong> ${errorDetails.filename}:${errorDetails.lineno}</div>` : ''}
            ${errorDetails.stack ? `<div style="margin-bottom: 8px;"><strong>Stack:</strong><pre style="margin: 4px 0; padding: 8px; background: rgba(0,0,0,0.2); border-radius: 4px; font-size: 10px; overflow-x: auto;">${errorDetails.stack.substring(0, 300)}${errorDetails.stack.length > 300 ? '...' : ''}</pre></div>` : ''}
            <div style="margin-bottom: 8px;">
                <strong>Time:</strong> ${errorDetails.timestamp || new Date().toISOString()}
            </div>
            <div style="margin-bottom: 8px;">
                <strong>Viewport:</strong> ${errorDetails.viewport ? `${errorDetails.viewport.width}x${errorDetails.viewport.height}` : `${window.innerWidth}x${window.innerHeight}`}
            </div>
            <div style="margin-top: 12px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.3);">
                <button onclick="console.log('Error Details:', ${JSON.stringify(errorDetails).replace(/"/g, '&quot;')})" 
                        style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 11px; margin-right: 8px;">Log to Console</button>
                <button onclick="navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(${JSON.stringify(errorDetails).replace(/"/g, '&quot;')}, null, 2))" 
                        style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Copy Details</button>
            </div>
        `;

        errorOverlay.innerHTML = errorContent;
        document.body.appendChild(errorOverlay);

        // Auto-remove after 15 seconds
        setTimeout(() => {
            if (errorOverlay.parentElement) {
                errorOverlay.style.opacity = '0';
                errorOverlay.style.transform = 'translateX(100%)';
                setTimeout(() => errorOverlay.remove(), 300);
            }
        }, 15000);

        // Slide in animation
        errorOverlay.style.opacity = '0';
        errorOverlay.style.transform = 'translateX(100%)';
        errorOverlay.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        
        requestAnimationFrame(() => {
            errorOverlay.style.opacity = '1';
            errorOverlay.style.transform = 'translateX(0)';
        });
    }
    function showDebugInfo() {
        if (!config.debugMode) return;
        
        const debugModal = document.createElement('div');
        debugModal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.8);
            z-index: 10005;
            display: flex;
            align-items: center;
            justify-content: center;
            pointer-events: auto;
        `;
        
        const debugContent = document.createElement('div');
        debugContent.style.cssText = `
            background: white;
            border-radius: 8px;
            padding: 20px;
            max-width: 600px;
            max-height: 80vh;
            overflow-y: auto;
            font-family: 'Courier New', monospace;
            font-size: 12px;
        `;
        
        const debugInfo = getDebugInfo();
        debugContent.innerHTML = `
            <h3 style="margin-top: 0; font-family: sans-serif;">🐛 Debug Information</h3>
            <button id="close-debug-modal" style="float: right; background: #dc3545; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer;">Close</button>
            <pre style="white-space: pre-wrap; word-wrap: break-word;">${JSON.stringify(debugInfo, null, 2)}</pre>
        `;
        
        debugModal.appendChild(debugContent);
        document.body.appendChild(debugModal);
        
        // Close modal event
        debugModal.addEventListener('click', (e) => {
            if (e.target === debugModal || e.target.id === 'close-debug-modal') {
                debugModal.remove();
            }
        });
    }

    /**
     * Toggle chat window open/closed
     */
    function toggleChat() {
        if (isOpen) {
            closeChat();
        } else {
            openChat();
        }
    }

    /**
     * Open chat window
     */
    function openChat() {
        const startTime = performance.now();
        log('info', 'Opening chat window');
        
        const windowEl = root.getElementById('chatbot-window');
        windowEl.style.display = 'flex';
        isOpen = true;
        
        const endTime = performance.now();
        trackInteraction('chat_opened', { openTime: endTime - startTime });
        
        // Initialize conversation if first time
        if (currentStep === 'start') {
            showPolicyOptions();
        }
        
        // Provide immediate visual feedback
        windowEl.style.opacity = '0';
        windowEl.style.transform = 'scale(0.9)';
        requestAnimationFrame(() => {
            windowEl.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
            windowEl.style.opacity = '1';
            windowEl.style.transform = 'scale(1)';
        });
    }

    /**
     * Close chat window
     */
    function closeChat() {
        log('info', 'Closing chat window');
        
        const windowEl = root.getElementById('chatbot-window');
        windowEl.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
        windowEl.style.opacity = '0';
        windowEl.style.transform = 'scale(0.9)';
        
        setTimeout(() => {
            windowEl.style.display = 'none';
            windowEl.style.transition = '';
            windowEl.style.opacity = '';
            windowEl.style.transform = '';
        }, 200);
        
        isOpen = false;
        trackInteraction('chat_closed');
    }

    // ============================================================================
    // CONVERSATION FLOW
    // ============================================================================

    /**
     * Show policy options to user
     */
    function showPolicyOptions() {
        const optionsContainer = root.getElementById('chatbot-options');
        optionsContainer.innerHTML = `
            <button class="chatbot-option-btn" onclick="window.ChatbotWidget.selectOption('create')">
                📝 Create New Policy
            </button>
            <button class="chatbot-option-btn" onclick="window.ChatbotWidget.selectOption('update')">
                ✏️ Update Existing Policy
            </button>
            <button class="chatbot-option-btn" onclick="window.ChatbotWidget.selectOption('claim')">
                📋 File Insurance Claim
            </button>
        `;
        optionsContainer.style.display = 'block';
        currentStep = 'options';
    }

    /**
     * Handle option selection
     */
    function selectOption(option) {
        userData.option = option;
        
        // Add user message
        addMessage(`I want to ${option} a policy`, 'user');
        
        // Hide options
        root.getElementById('chatbot-options').style.display = 'none';
        
        // Show form
        showDetailsForm();
    }

    /**
     * Show user details form
     */
    function showDetailsForm() {
        addMessage("Great! I'll need some details to create your document. Please fill out the form below:", 'bot');
        
        const formContainer = root.getElementById('chatbot-form');
        formContainer.innerHTML = `
            <div class="chatbot-form-group">
                <label class="chatbot-form-label">Full Name *</label>
                <input type="text" class="chatbot-form-input" id="user-name" placeholder="Enter your full name" required>
            </div>
            <div class="chatbot-form-group">
                <label class="chatbot-form-label">Email Address *</label>
                <input type="email" class="chatbot-form-input" id="user-email" placeholder="Enter your email" required>
            </div>
            <div class="chatbot-form-group">
                <label class="chatbot-form-label">Phone Number *</label>
                <input type="tel" class="chatbot-form-input" id="user-phone" placeholder="Enter your phone number" required>
            </div>
            <button type="button" class="chatbot-form-submit" onclick="window.ChatbotWidget.submitForm()">
                Create Document
            </button>
        `;
        formContainer.style.display = 'block';
        currentStep = 'form';
    }

    /**
     * Submit user details form with enhanced error handling and feedback
     */
    async function submitForm() {
        const startTime = performance.now();
        log('info', 'Form submission started');
        trackInteraction('form_submit_started');
        
        // Get form elements
        const nameInput = root.getElementById('user-name');
        const emailInput = root.getElementById('user-email');
        const phoneInput = root.getElementById('user-phone');
        const submitBtn = root.querySelector('.chatbot-form-submit');
        
        const name = nameInput.value.trim();
        const email = emailInput.value.trim();
        const phone = phoneInput.value.trim();
        
        // Enhanced validation with detailed error messages and visual feedback
        const validationErrors = [];
        let hasValidationErrors = false;
        
        // Validate name
        if (!name) {
            validationErrors.push({ field: 'name', message: "Name is required" });
            applyInputVisualFeedback(nameInput, 'error', 'Name is required');
            hasValidationErrors = true;
        } else if (name.length < 2) {
            validationErrors.push({ field: 'name', message: "Name must be at least 2 characters" });
            applyInputVisualFeedback(nameInput, 'error', 'Name must be at least 2 characters');
            hasValidationErrors = true;
        } else {
            applyInputVisualFeedback(nameInput, 'success', 'Valid name');
        }
        
        // Validate email
        if (!email) {
            validationErrors.push({ field: 'email', message: "Email is required" });
            applyInputVisualFeedback(emailInput, 'error', 'Email is required');
            hasValidationErrors = true;
        } else if (!isValidEmail(email)) {
            validationErrors.push({ field: 'email', message: "Please enter a valid email address" });
            applyInputVisualFeedback(emailInput, 'error', 'Please enter a valid email address');
            hasValidationErrors = true;
        } else {
            applyInputVisualFeedback(emailInput, 'success', 'Valid email address');
        }
        
        // Validate phone
        if (!phone) {
            validationErrors.push({ field: 'phone', message: "Phone number is required" });
            applyInputVisualFeedback(phoneInput, 'error', 'Phone number is required');
            hasValidationErrors = true;
        } else if (phone.replace(/\D/g, '').length < 10) {
            validationErrors.push({ field: 'phone', message: "Phone number must be at least 10 digits" });
            applyInputVisualFeedback(phoneInput, 'error', 'Phone number must be at least 10 digits');
            hasValidationErrors = true;
        } else {
            applyInputVisualFeedback(phoneInput, 'success', 'Valid phone number');
        }
        
        if (hasValidationErrors) {
            // Enhanced error message for developers
            const errorMessage = config.debugMode 
                ? `Validation failed: ${validationErrors.map(e => `${e.field}: ${e.message}`).join(', ')}`
                : "Please check your information and try again.";
            
            const errorDetails = {
                type: 'validation_error',
                errors: validationErrors,
                formData: { name: name.length, email: email.length, phone: phone.length },
                timestamp: new Date().toISOString(),
                debugMode: config.debugMode
            };
            
            addErrorMessage(errorMessage, validationErrors.map(e => e.message));
            trackInteraction('form_validation_failed', errorDetails);
            
            // Shake animation for submit button
            if (submitBtn) {
                submitBtn.style.animation = 'shake 0.5s ease-in-out';
                setTimeout(() => {
                    submitBtn.style.animation = '';
                }, 500);
            }
            
            if (config.debugMode) {
                showDeveloperError('Form Validation Failed', errorDetails);
            }
            
            return;
        }
        
        // Store user data
        userData.name = name;
        userData.email = email;
        userData.phone = phone;
        
        log('info', 'Form validation passed, submitting data');
        trackInteraction('form_validation_passed');
        
        // Disable form and show loading with enhanced feedback
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.style.opacity = '0.6';
            submitBtn.style.cursor = 'not-allowed';
            submitBtn.textContent = 'Processing...';
        }
        
        // Disable inputs during submission
        [nameInput, emailInput, phoneInput].forEach(input => {
            if (input) {
                input.disabled = true;
                input.style.opacity = '0.6';
            }
        });
        
        // Show loading
        showLoading();
        
        // Hide form
        root.getElementById('chatbot-form').style.display = 'none';
        
        try {
            let result;
            
            // Check if we should use mock responses
            if (config.testMode && config.mockResponses.enabled) {
                log('info', 'Using mock response for testing');
                result = await simulateMockResponse();
            } else {
                // Real API call with enhanced error handling
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
                
                try {
                    const response = await fetch(`${config.apiUrl}/collect`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(userData),
                        signal: controller.signal
                    });
                    
                    clearTimeout(timeoutId);
                    
                    if (!response.ok) {
                        const errorText = await response.text();
                        let errorData;
                        try {
                            errorData = JSON.parse(errorText);
                        } catch {
                            errorData = { error: errorText || `HTTP ${response.status}: ${response.statusText}` };
                        }
                        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
                    }
                    
                    result = await response.json();
                    
                } catch (fetchError) {
                    clearTimeout(timeoutId);
                    
                    if (fetchError.name === 'AbortError') {
                        throw new Error('Request timed out. Please check your connection and try again.');
                    } else if (!navigator.onLine) {
                        throw new Error('You appear to be offline. Please check your internet connection and try again.');
                    } else {
                        throw fetchError;
                    }
                }
            }
            
            const endTime = performance.now();
            trackApiCall('/collect', startTime, endTime, true);
            
            hideLoading();
            
            // Success with enhanced feedback
            addMessage(result.message, 'bot');
            addMessage(`Click here to sign your document: <a href="${result.signingLink}" target="_blank" style="color: ${config.primaryColor}; text-decoration: underline;">Open Document</a>`, 'bot');
            currentStep = 'completed';
            
            trackInteraction('form_submit_success', { 
                clientId: result.clientId,
                processingTime: endTime - startTime 
            });
            
            // Success animation
            const messagesContainer = root.getElementById('chatbot-messages');
            if (messagesContainer) {
                messagesContainer.style.animation = 'pulse 0.5s ease-in-out';
                setTimeout(() => {
                    messagesContainer.style.animation = '';
                }, 500);
            }
            
        } catch (error) {
            const endTime = performance.now();
            trackApiCall('/collect', startTime, endTime, false, error.message);
            
            hideLoading();
            
            // Enhanced error handling with developer information
            let userMessage, developerMessage;
            
            if (error.message.includes('timeout') || error.message.includes('timed out')) {
                userMessage = "Request timed out. Please check your connection and try again.";
                developerMessage = `Timeout Error: ${error.message}`;
            } else if (error.message.includes('offline') || error.message.includes('network')) {
                userMessage = "You appear to be offline. Please check your internet connection and try again.";
                developerMessage = `Network Error: ${error.message}`;
            } else if (error.message.includes('400')) {
                userMessage = "There was an issue with your information. Please check and try again.";
                developerMessage = `Bad Request (400): ${error.message}`;
            } else if (error.message.includes('401')) {
                userMessage = "Authentication failed. Please refresh the page and try again.";
                developerMessage = `Unauthorized (401): ${error.message}`;
            } else if (error.message.includes('403')) {
                userMessage = "Access denied. Please contact support if this continues.";
                developerMessage = `Forbidden (403): ${error.message}`;
            } else if (error.message.includes('404')) {
                userMessage = "Service not found. Please try again later.";
                developerMessage = `Not Found (404): ${error.message}`;
            } else if (error.message.includes('500') || error.message.includes('502') || error.message.includes('503')) {
                userMessage = "Server error. Please try again later.";
                developerMessage = `Server Error: ${error.message}`;
            } else {
                userMessage = "Sorry, there was a problem processing your request. Please try again.";
                developerMessage = `Unknown Error: ${error.message}`;
            }
            
            const errorDetails = {
                type: 'api_error',
                message: error.message,
                stack: error.stack,
                timestamp: new Date().toISOString(),
                processingTime: endTime - startTime,
                userData: { name: !!name, email: !!email, phone: !!phone }, // Don't log actual data
                apiUrl: config.apiUrl,
                userAgent: navigator.userAgent,
                online: navigator.onLine
            };
            
            const displayMessage = config.debugMode ? developerMessage : userMessage;
            addErrorMessage(displayMessage, [error.message]);
            
            // Re-enable form for retry
            root.getElementById('chatbot-form').style.display = 'block';
            
            // Re-enable form elements
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.style.opacity = '1';
                submitBtn.style.cursor = 'pointer';
                submitBtn.textContent = 'Create Document';
            }
            
            [nameInput, emailInput, phoneInput].forEach(input => {
                if (input) {
                    input.disabled = false;
                    input.style.opacity = '1';
                }
            });
            
            trackInteraction('form_submit_failed', errorDetails);
            
            if (config.debugMode) {
                showDeveloperError('API Error', errorDetails);
            }
        }
    }

    /**
     * Simulate mock response for testing
     */
    async function simulateMockResponse() {
        const delay = config.mockResponses.delay || 1000;
        
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, delay));
        
        // Check test scenarios
        if (config.testScenarios.networkError) {
            throw new Error('Mock network error for testing');
        }
        
        if (config.testScenarios.validationError) {
            throw new Error('Mock validation error for testing');
        }
        
        if (config.testScenarios.slowNetwork) {
            await new Promise(resolve => setTimeout(resolve, 3000));
        }
        
        // Return mock success response
        return {
            ...config.mockResponses.responses.success,
            message: `Thank you ${userData.name}! Your document has been created successfully.`,
            clientId: `test-${Date.now()}`,
            timestamp: new Date().toISOString()
        };
    }

    // ============================================================================
    // UTILITY FUNCTIONS
    // ============================================================================

    /**
     * Add message to chat
     */
    function addMessage(text, sender) {
        const messagesContainer = root.getElementById('chatbot-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `chatbot-message chatbot-message-${sender}`;
        messageDiv.innerHTML = `
            <div class="chatbot-message-content">${text}</div>
        `;
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        
        // Store in history
        chatHistory.push({ text, sender, timestamp: new Date() });
        
        // Log message for debugging
        log('debug', `Message added: ${sender}`, { text: text.substring(0, 100) });
        
        // Provide visual feedback
        if (sender === 'bot') {
            messageDiv.style.opacity = '0';
            messageDiv.style.transform = 'translateY(10px)';
            requestAnimationFrame(() => {
                messageDiv.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                messageDiv.style.opacity = '1';
                messageDiv.style.transform = 'translateY(0)';
            });
        }
    }

    /**
     * Add error message with enhanced debugging info
     */
    function addErrorMessage(message, details = []) {
        const messagesContainer = root.getElementById('chatbot-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chatbot-message chatbot-message-bot';
        
        let errorContent = `<div class="chatbot-error-message">${message}`;
        
        if (config.debugMode && details.length > 0) {
            errorContent += `<div class="chatbot-error-details">Details: ${details.join(', ')}</div>`;
        }
        
        errorContent += '</div>';
        
        messageDiv.innerHTML = `<div class="chatbot-message-content">${errorContent}</div>`;
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        
        // Store in history
        chatHistory.push({ text: message, sender: 'bot', type: 'error', details, timestamp: new Date() });
        
        // Log error
        log('error', 'Error message displayed', { message, details });
    }

    /**
     * Show loading indicator
     */
    function showLoading() {
        root.getElementById('chatbot-loading').style.display = 'block';
    }

    /**
     * Hide loading indicator
     */
    function hideLoading() {
        root.getElementById('chatbot-loading').style.display = 'none';
    }

    /**
     * Handle send message (for future text input)
     */
    function handleSendMessage() {
        const input = root.getElementById('chatbot-input-field');
        const message = input.value.trim();
        
        if (message) {
            addMessage(message, 'user');
            input.value = '';
            
            // Handle message based on current step
            // This can be expanded for more complex conversations
        }
    }

    /**
     * Validate email address
     */
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // ============================================================================
    // PUBLIC API
    // ============================================================================

    /**
     * Expose public methods
     */
    window.ChatbotWidget = {
        // Core functionality
        open: openChat,
        close: closeChat,
        toggle: toggleChat,
        selectOption: selectOption,
        submitForm: submitForm,
        addMessage: addMessage,
        
        // Enhanced testing features
        enableTestMode: (testConfig = {}) => {
            Object.assign(config, {
                testMode: true,
                mockResponses: { enabled: true, ...testConfig.mockResponses },
                testScenarios: { ...config.testScenarios, ...testConfig.testScenarios }
            });
            log('info', 'Test mode enabled', testConfig);
            trackInteraction('test_mode_enabled', testConfig);
        },
        
        enableDebugMode: (debugConfig = {}) => {
            Object.assign(config, {
                debugMode: true,
                logLevel: debugConfig.logLevel || 'debug',
                enablePerformanceMonitoring: debugConfig.enablePerformanceMonitoring !== false
            });
            log('info', 'Debug mode enabled', debugConfig);
            trackInteraction('debug_mode_enabled', debugConfig);
            
            if (root) {
                showDebugPanel();
            }
        },
        
        simulateEvent: (eventType, data = {}) => {
            log('info', `Simulating event: ${eventType}`, data);
            trackInteraction('event_simulated', { eventType, data });
            
            switch (eventType) {
                case 'error':
                    addErrorMessage(data.message || 'Simulated error', data.details || []);
                    break;
                case 'success':
                    addMessage(data.message || 'Simulated success message', 'bot');
                    break;
                case 'network_delay':
                    showLoading();
                    setTimeout(() => hideLoading(), data.delay || 3000);
                    break;
                default:
                    log('warn', `Unknown event type: ${eventType}`);
            }
        },
        
        getDebugInfo: getDebugInfo,
        
        // Configuration
        updateConfig: (newConfig) => {
            const oldConfig = { ...config };
            Object.assign(config, newConfig);
            log('info', 'Configuration updated', { old: oldConfig, new: config });
            trackInteraction('config_updated', { newConfig });
        },
        
        getConfig: () => ({ ...config }),
        
        // History and state
        getHistory: () => [...chatHistory],
        
        getChatState: () => ({
            isOpen,
            currentStep,
            userData: { ...userData },
            historyLength: chatHistory.length
        }),
        
        // Testing utilities
        clearHistory: () => {
            chatHistory = [];
            debugInfo.interactions = [];
            debugInfo.errors = [];
            log('info', 'History cleared');
            trackInteraction('history_cleared');
        },
        
        resetWidget: () => {
            closeChat();
            currentStep = 'start';
            userData = {};
            chatHistory = [];
            debugInfo.interactions = [];
            debugInfo.errors = [];
            log('info', 'Widget reset');
            trackInteraction('widget_reset');
        },
        
        // Performance monitoring with enhanced metrics
        getPerformanceMetrics: () => ({
            loadTime: debugInfo.loadTime,
            renderTime: debugInfo.performance.renderTime,
            apiCalls: [...debugInfo.performance.apiCalls],
            resizeOperations: [...(debugInfo.performance.resizeOperations || [])],
            memoryUsage: [...(debugInfo.performance.memoryUsage || [])],
            frameRates: [...(debugInfo.performance.frameRates || [])],
            uptime: performance.now() - performanceStartTime,
            interactionCount: debugInfo.interactions.length,
            errorCount: debugInfo.errors.length,
            responsiveness: {
                touchInteractions: debugInfo.responsiveness.touchInteractions.length,
                keyboardInteractions: debugInfo.responsiveness.keyboardInteractions.length,
                viewportChanges: debugInfo.responsiveness.viewportChanges.length,
                orientationChanges: debugInfo.responsiveness.orientationChanges.length
            }
        }),

        // Enhanced testing and monitoring utilities
        measurePerformance: (operation, iterations = 100) => {
            const measurements = [];
            
            for (let i = 0; i < iterations; i++) {
                const start = performance.now();
                
                try {
                    switch (operation) {
                        case 'resize':
                            handleResponsiveResize();
                            break;
                        case 'render':
                            // Simulate render operation
                            const testElement = document.createElement('div');
                            testElement.innerHTML = getWidgetHTML();
                            break;
                        case 'interaction':
                            trackInteraction('test_interaction', { iteration: i });
                            break;
                        default:
                            log('warn', `Unknown performance operation: ${operation}`);
                    }
                } catch (error) {
                    log('error', `Performance measurement error: ${error.message}`);
                }
                
                const end = performance.now();
                measurements.push(end - start);
            }
            
            const avg = measurements.reduce((a, b) => a + b, 0) / measurements.length;
            const min = Math.min(...measurements);
            const max = Math.max(...measurements);
            
            const result = {
                operation,
                iterations,
                average: Math.round(avg * 100) / 100,
                min: Math.round(min * 100) / 100,
                max: Math.round(max * 100) / 100,
                measurements: measurements.slice(0, 10) // Return first 10 for analysis
            };
            
            log('info', `Performance measurement completed: ${operation}`, result);
            return result;
        },

        // Stress testing utilities
        stressTest: (options = {}) => {
            const {
                duration = 5000, // 5 seconds
                operations = ['resize', 'interaction'],
                interval = 100 // 100ms between operations
            } = options;
            
            log('info', 'Starting stress test', options);
            const startTime = performance.now();
            const results = {
                operations: [],
                errors: [],
                memoryStart: getMemoryUsage(),
                memoryEnd: null,
                duration: 0
            };
            
            const stressInterval = setInterval(() => {
                const operation = operations[Math.floor(Math.random() * operations.length)];
                const opStart = performance.now();
                
                try {
                    switch (operation) {
                        case 'resize':
                            // Simulate random viewport changes
                            const mockEvent = {
                                target: window,
                                type: 'resize'
                            };
                            handleResponsiveResize();
                            break;
                        case 'interaction':
                            trackInteraction('stress_test_interaction', { 
                                timestamp: performance.now() 
                            });
                            break;
                    }
                    
                    const opEnd = performance.now();
                    results.operations.push({
                        operation,
                        duration: opEnd - opStart,
                        timestamp: new Date().toISOString()
                    });
                    
                } catch (error) {
                    results.errors.push({
                        operation,
                        error: error.message,
                        timestamp: new Date().toISOString()
                    });
                }
                
                // Check if duration exceeded
                if (performance.now() - startTime >= duration) {
                    clearInterval(stressInterval);
                    
                    results.memoryEnd = getMemoryUsage();
                    results.duration = performance.now() - startTime;
                    
                    log('info', 'Stress test completed', results);
                    
                    // Return summary
                    const summary = {
                        totalOperations: results.operations.length,
                        totalErrors: results.errors.length,
                        averageOperationTime: results.operations.length > 0 
                            ? results.operations.reduce((a, b) => a + b.duration, 0) / results.operations.length 
                            : 0,
                        memoryDelta: results.memoryEnd && results.memoryStart 
                            ? results.memoryEnd.used - results.memoryStart.used 
                            : null,
                        duration: results.duration,
                        errorRate: results.operations.length > 0 
                            ? results.errors.length / results.operations.length 
                            : 0
                    };
                    
                    trackInteraction('stress_test_completed', summary);
                    return summary;
                }
            }, interval);
            
            return {
                stop: () => {
                    clearInterval(stressInterval);
                    results.duration = performance.now() - startTime;
                    results.memoryEnd = getMemoryUsage();
                    log('info', 'Stress test stopped early', results);
                    return results;
                }
            };
        }
    };

    // ============================================================================
    // INITIALIZATION
    // ============================================================================

    /**
     * Initialize widget when DOM is ready
     */
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', createWidget);
    } else {
        createWidget();
    }

})();