# Policy Chatbot Widget

An embeddable chatbot widget for insurance policy management that can be integrated into any website with a single script tag.

## 🚀 Quick Start

Add this single line to your website:

```html
<script src="https://your-domain.com/chatbot-widget/embed.js" 
        data-api-url="http://localhost:5000"></script>
```

## 📋 Features

- **Easy Integration**: Just one script tag
- **Responsive Design**: Works on desktop and mobile
- **Customizable**: Match your brand colors and messaging
- **Conversational Flow**: Step-by-step user guidance
- **Document Integration**: Direct connection to DocuSeal
- **No Dependencies**: Pure JavaScript, no external libraries

## ⚙️ Configuration Options

| Attribute | Description | Default |
|-----------|-------------|---------|
| `data-api-url` | Your backend API URL (required) | - |
| `data-position` | Widget position: "bottom-right" or "bottom-left" | "bottom-right" |
| `data-primary-color` | Theme color (hex code) | "#007bff" |
| `data-title` | Chatbot title | "Policy Assistant" |
| `data-subtitle` | Subtitle text | "How can I help you today?" |
| `data-welcome-message` | Initial greeting message | Default welcome text |

## 🎨 Customization Examples

### Basic Integration
```html
<script src="embed.js" data-api-url="http://localhost:5000"></script>
```

### Custom Styling
```html
<script src="embed.js" 
        data-api-url="http://localhost:5000"
        data-position="bottom-left"
        data-primary-color="#28a745"
        data-title="Insurance Helper"
        data-subtitle="Need help with your policy?"
        data-welcome-message="Hi! I'm here to help with all your insurance needs.">
</script>
```

### Brand Matching
```html
<script src="embed.js" 
        data-api-url="https://api.yourcompany.com"
        data-primary-color="#ff6b35"
        data-title="YourCompany Assistant"
        data-subtitle="We're here to help!"
        data-welcome-message="Welcome to YourCompany! How can I assist you with your policy today?">
</script>
```

## 🔧 Installation Options

### Option 1: Direct Hosting
1. Upload `embed.js` to your web server
2. Reference it directly in your HTML

### Option 2: CDN Integration
1. Host the file on a CDN
2. Reference the CDN URL

### Option 3: Local Development
1. Use the file locally for testing
2. Update the `data-api-url` to point to your backend

## 📱 Mobile Responsive

The widget automatically adapts to mobile devices:
- Full-screen chat on small screens
- Touch-friendly interface
- Optimized for mobile keyboards

## 🎯 Use Cases

- **Insurance Websites**: Policy creation, updates, claims
- **Customer Support**: 24/7 automated assistance
- **Lead Generation**: Capture potential customers
- **Document Signing**: Streamlined DocuSeal integration

## 🔒 Security

- All communications use HTTPS
- No sensitive data stored in widget
- Secure API integration
- CORS-compliant requests

## 🌐 Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers

## 📊 Analytics Integration

The widget can be extended to work with analytics platforms:

```javascript
// Example: Track chatbot interactions
window.PolicyChatbotWidget.onMessage = function(message, isUser) {
    if (window.gtag) {
        gtag('event', 'chatbot_message', {
            'message_type': isUser ? 'user' : 'bot',
            'message_content': message
        });
    }
};
```

## 🛠️ Development

### File Structure
```
chatbot-widget/
├── embed.js           # Main widget script
├── demo-website.html  # Integration example
├── index.html         # Standalone version
├── style.css          # Standalone styles
├── script.js          # Standalone logic
└── README.md          # This file
```

### Testing Locally
1. Start your backend server: `npm run dev`
2. Open `demo-website.html` in a browser
3. Test the chatbot functionality

### Customizing the Widget
1. Modify `embed.js` for functionality changes
2. Update CSS variables for styling
3. Test across different websites

## 🚀 Deployment

### Production Checklist
- [ ] Update API URL to production endpoint
- [ ] Test on target website
- [ ] Verify CORS settings
- [ ] Test mobile responsiveness
- [ ] Validate all conversation flows

### CDN Deployment
```bash
# Upload to your CDN
aws s3 cp embed.js s3://your-cdn-bucket/chatbot-widget/
```

## 📞 Support

For integration support or customization requests, contact your development team.

## 📄 License

This widget is part of the Policy Management System. All rights reserved.