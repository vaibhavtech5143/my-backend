/**
 * Modern Chatbot Widget - Embeddable Version
 * Simple, clean, and production-ready widget for embedding on any website
 */

(function() {
    'use strict';

    // Configuration
    const defaultConfig = {
        apiUrl: window.location.origin + '/api/chatbot',
        position: 'bottom-right', // 'bottom-right' or 'bottom-left'
        primaryColor: '#667eea',
        backgroundColor: '#ffffff',
        textColor: '#333333',
        title: 'Policy Assistant',
        subtitle: 'How can I help you today?',
        autoOpen: false,
        zIndex: 10000
    };

    // Merge with user config
    const config = Object.assign({}, defaultConfig, window.ChatbotConfig || {});

    // State
    let isOpen = false;
    let currentStep = 'start';
    let userData = {};
    let widgetContainer = null;
    let chatContainer = null;
    let messagesContainer = null;
    let typingIndicator = null;
    const avatarBot = '🤖';
    const avatarUser = '🧑';
    let flowStep = null;
    let flowData = {};
    let currentClientId = null;
    let statusTimer = null;
    let statusBadge = null;

    // Create widget HTML structure
    function createWidget() {
        // Create main container
        widgetContainer = document.createElement('div');
        widgetContainer.id = 'chatbot-widget';
        widgetContainer.style.cssText = `
            position: fixed;
            ${config.position === 'bottom-right' ? 'right: 20px;' : 'left: 20px;'}
            bottom: 20px;
            width: min(420px, 92vw);
            height: 640px;
            max-height: calc(100vh - 40px);
            background: ${config.backgroundColor};
            border-radius: 20px;
            box-shadow: 0 16px 50px rgba(0, 0, 0, 0.18);
            z-index: ${config.zIndex};
            display: flex;
            flex-direction: column;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            transition: transform 0.3s ease, opacity 0.3s ease;
            transform: translateY(100px);
            opacity: 0;
            pointer-events: none;
        `;

        // Create header
        const header = document.createElement('div');
        header.style.cssText = `
            background: linear-gradient(135deg, ${config.primaryColor} 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            border-radius: 20px 20px 0 0;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
        `;

        const headerContent = document.createElement('div');
        headerContent.innerHTML = `
            <h3 style="margin: 0; font-size: 18px; font-weight: 600;">${config.title}</h3>
            <p style="margin: 5px 0 0 0; font-size: 12px; opacity: 0.9; display:flex; align-items:center; gap:6px;">
              <span style="display:inline-flex; width:8px; height:8px; border-radius:50%; background:#4ade80; box-shadow:0 0 0 6px rgba(74,222,128,0.2);"></span>
              ${config.subtitle}
            </p>
        `;

        const closeButton = document.createElement('button');
        closeButton.innerHTML = '✕';
        closeButton.style.cssText = `
            background: rgba(255, 255, 255, 0.2);
            border: none;
            color: white;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            cursor: pointer;
            font-size: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: background 0.2s;
        `;
        closeButton.onmouseover = () => closeButton.style.background = 'rgba(255, 255, 255, 0.3)';
        closeButton.onmouseout = () => closeButton.style.background = 'rgba(255, 255, 255, 0.2)';
        closeButton.onclick = closeWidget;

        header.appendChild(headerContent);
        header.appendChild(closeButton);

        // Create chat container
        chatContainer = document.createElement('div');
        chatContainer.style.cssText = `
            flex: 1;
            overflow-y: auto;
            padding: 20px;
            background: #f8f9fa;
        `;

        messagesContainer = document.createElement('div');
        messagesContainer.id = 'chatbot-messages';
        messagesContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 15px;
        `;

        // Status badge
        statusBadge = document.createElement('div');
        statusBadge.style.cssText = `
            display: none;
            align-items: center;
            gap: 6px;
            font-size: 12px;
            color: #0f172a;
            background: #e0e7ff;
            border: 1px solid rgba(102,126,234,0.3);
            padding: 8px 10px;
            border-radius: 10px;
            margin-bottom: 8px;
            box-shadow: inset 0 0 0 1px rgba(255,255,255,0.4);
        `;
        chatContainer.appendChild(statusBadge);

        chatContainer.appendChild(messagesContainer);
        widgetContainer.appendChild(header);
        widgetContainer.appendChild(chatContainer);

        // Create input container
        const inputContainer = document.createElement('div');
        inputContainer.id = 'chatbot-input-container';
        inputContainer.style.cssText = `
            padding: 15px;
            background: white;
            border-top: 1px solid #e0e0e0;
        `;

        const inputWrapper = document.createElement('div');
        inputWrapper.style.cssText = `
            display: flex;
            gap: 10px;
            align-items: center;
        `;

        const input = document.createElement('input');
        input.type = 'text';
        input.id = 'chatbot-input';
        input.placeholder = 'Type your answer...';
        input.style.cssText = `
            flex: 1;
            padding: 10px 15px;
            border: 2px solid #e0e0e0;
            border-radius: 20px;
            font-size: 14px;
            outline: none;
        `;
        input.onfocus = () => input.style.borderColor = config.primaryColor;
        input.onblur = () => input.style.borderColor = '#e0e0e0';
        input.onkeypress = (e) => {
            if (e.key === 'Enter') handleFlowInput();
        };

        const sendBtn = document.createElement('button');
        sendBtn.innerHTML = '➤';
        sendBtn.style.cssText = `
            width: 42px;
            height: 42px;
            border-radius: 50%;
            background: ${config.primaryColor};
            border: none;
            color: white;
            cursor: pointer;
            font-size: 18px;
        `;
        sendBtn.onclick = handleFlowInput;

        inputWrapper.appendChild(input);
        inputWrapper.appendChild(sendBtn);
        inputContainer.appendChild(inputWrapper);
        widgetContainer.appendChild(inputContainer);

        // Create toggle button
        const toggleButton = document.createElement('button');
        toggleButton.id = 'chatbot-toggle';
        toggleButton.innerHTML = '💬';
        toggleButton.style.cssText = `
            position: fixed;
            ${config.position === 'bottom-right' ? 'right: 20px;' : 'left: 20px;'}
            bottom: 20px;
            width: 60px;
            height: 60px;
            border-radius: 50%;
            background: linear-gradient(135deg, ${config.primaryColor} 0%, #764ba2 100%);
            border: none;
            color: white;
            font-size: 24px;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            z-index: ${config.zIndex - 1};
            transition: transform 0.2s;
        `;
        toggleButton.onmouseover = () => toggleButton.style.transform = 'scale(1.1)';
        toggleButton.onmouseout = () => toggleButton.style.transform = 'scale(1)';
        toggleButton.onclick = toggleWidget;

        document.body.appendChild(toggleButton);
        document.body.appendChild(widgetContainer);

        // Initialize chatbot
        initChatbot();

        // Auto-open if configured
        if (config.autoOpen) {
            setTimeout(() => openWidget(), 1000);
        }
    }

    function openWidget() {
        if (isOpen) return;
        isOpen = true;
        widgetContainer.style.transform = 'translateY(0)';
        widgetContainer.style.opacity = '1';
        widgetContainer.style.pointerEvents = 'auto';
        document.getElementById('chatbot-toggle').style.display = 'none';
    }

    function closeWidget() {
        if (!isOpen) return;
        isOpen = false;
        widgetContainer.style.transform = 'translateY(100px)';
        widgetContainer.style.opacity = '0';
        widgetContainer.style.pointerEvents = 'none';
        document.getElementById('chatbot-toggle').style.display = 'block';
    }

    function toggleWidget() {
        if (isOpen) {
            closeWidget();
        } else {
            openWidget();
        }
    }

    function addMessage(text, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.style.cssText = `
            display: flex;
            justify-content: ${sender === 'user' ? 'flex-end' : 'flex-start'};
            align-items: flex-end;
            gap: 8px;
            animation: fadeIn 0.3s ease;
        `;

        if (sender === 'bot') {
            const avatar = document.createElement('div');
            avatar.textContent = avatarBot;
            avatar.style.cssText = `
                width: 28px;
                height: 28px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 18px;
                background: #eef2ff;
                border-radius: 50%;
                box-shadow: inset 0 0 0 1px rgba(0,0,0,0.05);
            `;
            messageDiv.appendChild(avatar);
        }

        const messageContent = document.createElement('div');
        messageContent.style.cssText = `
            max-width: 75%;
            padding: 10px 15px;
            border-radius: 18px;
            word-wrap: break-word;
            font-size: 14px;
            line-height: 1.4;
            ${sender === 'user' 
                ? `background: linear-gradient(135deg, ${config.primaryColor} 0%, #764ba2 100%); color: white; border-bottom-right-radius: 4px;`
                : `background: white; color: ${config.textColor}; border-bottom-left-radius: 4px; box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);`
            }
        `;
        messageContent.textContent = text;

        messageDiv.appendChild(messageContent);
        if (sender === 'user') {
            const avatar = document.createElement('div');
            avatar.textContent = avatarUser;
            avatar.style.cssText = `
                width: 28px;
                height: 28px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 18px;
                background: #fff7ed;
                border-radius: 50%;
                box-shadow: inset 0 0 0 1px rgba(0,0,0,0.05);
            `;
            messageDiv.appendChild(avatar);
        }
        messagesContainer.appendChild(messageDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function showTyping() {
        if (typingIndicator) return;
        typingIndicator = document.createElement('div');
        typingIndicator.style.cssText = `
            display: flex;
            justify-content: flex-start;
            align-items: center;
            gap: 8px;
            padding: 4px 0;
        `;

        const avatar = document.createElement('div');
        avatar.textContent = avatarBot;
        avatar.style.cssText = `
            width: 26px;
            height: 26px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            background: #eef2ff;
            border-radius: 50%;
            box-shadow: inset 0 0 0 1px rgba(0,0,0,0.05);
        `;

        const bubble = document.createElement('div');
        bubble.style.cssText = `
            background: white;
            color: ${config.textColor};
            padding: 8px 12px;
            border-radius: 18px;
            border-bottom-left-radius: 4px;
            box-shadow: 0 2px 5px rgba(0, 0, 0, 0.08);
            display: inline-flex;
            align-items: center;
            gap: 4px;
        `;

        ['dot1','dot2','dot3'].forEach((_, idx) => {
            const dot = document.createElement('div');
            dot.style.cssText = `
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #bbb;
                animation: chatbot-typing 1.2s infinite;
                animation-delay: ${idx * 0.15}s;
            `;
            bubble.appendChild(dot);
        });

        typingIndicator.appendChild(avatar);
        typingIndicator.appendChild(bubble);
        messagesContainer.appendChild(typingIndicator);
        chatContainer.scrollTop = chatContainer.scrollHeight;

        // Inject keyframes once
        if (!document.getElementById('chatbot-typing-style')) {
            const style = document.createElement('style');
            style.id = 'chatbot-typing-style';
            style.textContent = `
                @keyframes chatbot-typing {
                    0%, 60%, 100% { transform: translateY(0); opacity: 0.6; }
                    30% { transform: translateY(-4px); opacity: 1; }
                }
            `;
            document.head.appendChild(style);
        }
    }

    function hideTyping() {
        if (typingIndicator && typingIndicator.parentNode) {
            typingIndicator.parentNode.removeChild(typingIndicator);
        }
        typingIndicator = null;
    }

    function addBotMessage(text, delay = 500) {
        showTyping();
        setTimeout(() => {
            hideTyping();
            addMessage(text, 'bot');
        }, delay);
    }

    function setStatusBadge(text, color, bg) {
        if (!statusBadge) return;
        statusBadge.style.display = 'inline-flex';
        statusBadge.style.background = bg || '#eef2ff';
        statusBadge.style.borderColor = color || '#667eea';
        statusBadge.innerHTML = `
            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};"></span>
            <span>${text}</span>
        `;
    }

    async function pollStatus() {
        if (!currentClientId) return;
        try {
            const res = await fetch(`${config.apiUrl}/status/${currentClientId}`);
            if (!res.ok) return;
            const data = await res.json();
            const status = (data.status || '').toLowerCase();
            if (status === 'completed') {
                setStatusBadge('Completed', '#16a34a', '#ecfdf3');
                addBotMessage('🎉 Your document is signed and completed!', 300);
                clearInterval(statusTimer);
                statusTimer = null;
            } else if (status === 'document_viewed') {
                setStatusBadge('Viewed', '#0ea5e9', '#e0f2fe');
            } else if (status === 'failed') {
                setStatusBadge('Declined / Failed', '#dc2626', '#fee2e2');
                addBotMessage('It seems the signing was declined. Want to try again?', 300);
                clearInterval(statusTimer);
                statusTimer = null;
            } else {
                setStatusBadge('Awaiting signature', '#f59e0b', '#fff7ed');
            }
        } catch (err) {
            // silently ignore polling errors
        }
    }

    function startStatusPolling() {
        if (statusTimer) clearInterval(statusTimer);
        statusTimer = setInterval(pollStatus, 8000);
    }

    function showOptions(options) {
        const optionsDiv = document.createElement('div');
        optionsDiv.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 10px;
            margin-top: 10px;
        `;

        options.forEach(option => {
            const button = document.createElement('button');
            button.textContent = option.label;
            button.style.cssText = `
                background: white;
                border: 2px solid ${config.primaryColor};
                color: ${config.primaryColor};
                padding: 12px 20px;
                border-radius: 12px;
                cursor: pointer;
                font-size: 14px;
                font-weight: 500;
                text-align: left;
                transition: all 0.3s;
            `;
            button.onmouseover = () => {
                button.style.background = config.primaryColor;
                button.style.color = 'white';
            };
            button.onmouseout = () => {
                button.style.background = 'white';
                button.style.color = config.primaryColor;
            };
            button.onclick = () => selectOption(option);
            optionsDiv.appendChild(button);
        });

        const messageDiv = document.createElement('div');
        messageDiv.style.cssText = 'display: flex; justify-content: flex-start;';
        messageDiv.appendChild(optionsDiv);
        messagesContainer.appendChild(messageDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function selectOption(option) {
        userData.option = option.key;
        addMessage(option.label, 'user');
        
        // Remove options
        const optionsContainer = document.querySelector('#chatbot-messages > div:last-child');
        if (optionsContainer) {
            optionsContainer.remove();
        }
        
        // Start multi-step flow
        flowStep = 0;
        flowData = {};
        askNextField();
    }

    // Multi-step conversational flow
    function askNextField() {
        const fields = [
            { key: 'name', prompt: 'Great! What is your full name?' },
            { key: 'email', prompt: 'Thanks. What is your email address?' },
            { key: 'phone', prompt: 'And your phone number?' }
        ];

        if (flowStep === null) return;
        if (flowStep >= fields.length) {
            submitDetails();
            return;
        }

        const current = fields[flowStep];
        addBotMessage(current.prompt, 250);
        const inputEl = document.getElementById('chatbot-input');
        if (inputEl) {
            inputEl.value = '';
            inputEl.placeholder = current.prompt;
            inputEl.focus();
        }
    }

    function handleFlowInput() {
        const inputEl = document.getElementById('chatbot-input');
        if (!inputEl) return;
        const value = (inputEl.value || '').trim();
        if (!value) return;

        const fields = ['name', 'email', 'phone'];
        if (flowStep === null || flowStep >= fields.length) return;

        const key = fields[flowStep];
        flowData[key] = value;
        addMessage(value, 'user');

        flowStep += 1;
        askNextField();
    }

    async function submitDetails() {
        userData = {
            option: userData.option,
            name: flowData.name,
            email: flowData.email,
            phone: flowData.phone
        };

        addMessage(`Name: ${userData.name}\nEmail: ${userData.email}\nPhone: ${userData.phone}`, 'user');

        const loadingDiv = document.createElement('div');
        loadingDiv.id = 'chatbot-loading';
        loadingDiv.textContent = 'Processing...';
        loadingDiv.style.cssText = `
            padding: 10px 15px;
            background: white;
            border-radius: 12px;
            font-size: 14px;
            color: ${config.textColor};
        `;
        messagesContainer.appendChild(loadingDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;

        try {
            const response = await fetch(`${config.apiUrl}/collect`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });

            const data = await response.json();
            const loading = document.getElementById('chatbot-loading');
            if (loading) loading.remove();

            if (response.ok && data.signingLink) {
                currentClientId = data.clientId;
                startStatusPolling();
                setStatusBadge('Awaiting signature', '#f59e0b', '#fff7ed');
                addBotMessage('Thanks! Use the link below to sign.', 400);

                const linkDiv = document.createElement('div');
                linkDiv.style.cssText = `
                    background: #e8f5e9;
                    padding: 15px;
                    border-radius: 12px;
                    border-left: 4px solid #4caf50;
                `;
                linkDiv.innerHTML = `
                    <strong style="display: block; margin-bottom: 10px;">📄 Sign Your Document</strong>
                    <a href="${data.signingLink}" target="_blank" style="color: #2e7d32; word-break: break-all; text-decoration: none;">${data.signingLink}</a>
                    <p style="margin-top: 10px; font-size: 12px; color: #666;">Your Client ID: ${data.clientId}</p>
                `;
                
                const messageDiv = document.createElement('div');
                messageDiv.style.cssText = 'display: flex; justify-content: flex-start;';
                messageDiv.appendChild(linkDiv);
                messagesContainer.appendChild(messageDiv);
                chatContainer.scrollTop = chatContainer.scrollHeight;
            } else {
                addBotMessage(data.error || 'Sorry, something went wrong.');
            }
        } catch (error) {
            const loading = document.getElementById('chatbot-loading');
            if (loading) loading.remove();
            addBotMessage('Sorry, I encountered an error. Please try again.');
        }
    }

    async function initChatbot() {
        try {
            const response = await fetch(`${config.apiUrl}/start`);
            const data = await response.json();
            addBotMessage(data.message, 400);
            if (data.options) {
                setTimeout(() => showOptions(data.options), 700);
            }
        } catch (error) {
            addBotMessage('Sorry, I encountered an error connecting to the server.');
        }
    }

    // Public API
    window.ChatbotWidget = {
        open: openWidget,
        close: closeWidget,
        toggle: toggleWidget,
        addMessage: addMessage,
        getConfig: () => config
    };

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', createWidget);
    } else {
        createWidget();
    }
})();
