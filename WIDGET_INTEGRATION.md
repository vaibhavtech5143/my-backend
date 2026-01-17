# Chatbot Widget Integration Guide

This guide will help you integrate the chatbot widget into your website.

## 📋 Table of Contents

1. [Standalone Chatbot UI](#standalone-chatbot-ui)
2. [Embeddable Widget](#embeddable-widget)
3. [Configuration Options](#configuration-options)
4. [API Methods](#api-methods)
5. [Examples](#examples)

## 🖥️ Standalone Chatbot UI

The standalone chatbot UI is a full-page interface that you can link to directly or embed in an iframe.

### Access the UI

```
http://your-domain.com/chatbot
```

### Features

- Full-screen chatbot interface
- Modern, responsive design
- Mobile-friendly
- Complete conversation flow
- Document signing integration

## 🔌 Embeddable Widget

The embeddable widget can be added to any website with just a few lines of code.

### Basic Integration

Add these two script tags to your HTML:

```html
<!-- Configure the chatbot -->
<script>
  window.ChatbotConfig = {
    apiUrl: 'http://your-domain.com/api/chatbot'
  };
</script>

<!-- Load the widget -->
<script src="http://your-domain.com/widget/widget.js"></script>
```

### Quick Start Example

```html
<!DOCTYPE html>
<html>
<head>
    <title>My Website</title>
</head>
<body>
    <h1>Welcome to My Website</h1>
    
    <!-- Chatbot Configuration -->
    <script>
        window.ChatbotConfig = {
            apiUrl: 'http://localhost:5000/api/chatbot',
            position: 'bottom-right',
            primaryColor: '#667eea',
            title: 'Policy Assistant',
            subtitle: 'How can I help you today?',
            autoOpen: false
        };
    </script>
    
    <!-- Load Widget -->
    <script src="http://localhost:5000/widget/widget.js"></script>
</body>
</html>
```

## ⚙️ Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `apiUrl` | string | **Required** | Your backend API URL |
| `position` | string | `'bottom-right'` | Widget position: `'bottom-right'` or `'bottom-left'` |
| `primaryColor` | string | `'#667eea'` | Primary theme color (hex code) |
| `backgroundColor` | string | `'#ffffff'` | Widget background color |
| `textColor` | string | `'#333333'` | Text color |
| `title` | string | `'Policy Assistant'` | Chatbot title |
| `subtitle` | string | `'How can I help you today?'` | Chatbot subtitle |
| `autoOpen` | boolean | `false` | Auto-open chat on page load |
| `zIndex` | number | `10000` | CSS z-index value |

### Configuration Example

```javascript
window.ChatbotConfig = {
    // Required
    apiUrl: 'https://your-api-domain.com/api/chatbot',
    
    // Appearance
    position: 'bottom-right',
    primaryColor: '#007bff',
    backgroundColor: '#ffffff',
    textColor: '#333333',
    
    // Content
    title: 'Your Company Assistant',
    subtitle: 'We're here to help!',
    
    // Behavior
    autoOpen: false,
    zIndex: 10000
};
```

## 🎮 API Methods

Control the widget programmatically:

```javascript
// Open the chatbot
ChatbotWidget.open();

// Close the chatbot
ChatbotWidget.close();

// Toggle open/closed state
ChatbotWidget.toggle();

// Add a custom message
ChatbotWidget.addMessage('Hello from your website!', 'bot');

// Get current configuration
const config = ChatbotWidget.getConfig();
```

## 📱 Responsive Design

The widget automatically adapts to different screen sizes:

- **Desktop**: Floating widget in corner
- **Tablet**: Optimized sizing
- **Mobile**: Full-screen overlay

## 🎨 Customization Examples

### Brand Matching

```javascript
window.ChatbotConfig = {
    apiUrl: 'https://your-api.com/api/chatbot',
    primaryColor: '#ff6b35',        // Your brand color
    backgroundColor: '#ffffff',
    title: 'YourCompany Assistant',
    subtitle: 'Welcome! How can we help?',
    position: 'bottom-left'
};
```

### Auto-Open on Page Load

```javascript
window.ChatbotConfig = {
    apiUrl: 'https://your-api.com/api/chatbot',
    autoOpen: true,  // Opens automatically when page loads
    title: 'Welcome!',
    subtitle: 'Start a conversation'
};
```

### Dark Theme

```javascript
window.ChatbotConfig = {
    apiUrl: 'https://your-api.com/api/chatbot',
    primaryColor: '#667eea',
    backgroundColor: '#1a1a1a',
    textColor: '#ffffff',
    title: 'Dark Mode Assistant'
};
```

## 🔧 Integration with Frameworks

### React

```jsx
import { useEffect } from 'react';

function App() {
    useEffect(() => {
        window.ChatbotConfig = {
            apiUrl: 'https://your-api.com/api/chatbot'
        };

        const script = document.createElement('script');
        script.src = 'https://your-domain.com/widget/widget.js';
        document.body.appendChild(script);

        return () => {
            document.body.removeChild(script);
        };
    }, []);

    return <div>My App</div>;
}
```

### Vue.js

```vue
<template>
    <div>My App</div>
</template>

<script>
export default {
    mounted() {
        window.ChatbotConfig = {
            apiUrl: 'https://your-api.com/api/chatbot'
        };

        const script = document.createElement('script');
        script.src = 'https://your-domain.com/widget/widget.js';
        document.body.appendChild(script);
    }
};
</script>
```

### Angular

```typescript
import { Component, OnInit } from '@angular/core';

@Component({
    selector: 'app-root',
    template: '<div>My App</div>'
})
export class AppComponent implements OnInit {
    ngOnInit() {
        (window as any).ChatbotConfig = {
            apiUrl: 'https://your-api.com/api/chatbot'
        };

        const script = document.createElement('script');
        script.src = 'https://your-domain.com/widget/widget.js';
        document.body.appendChild(script);
    }
}
```

## 📍 Available Routes

- **Standalone UI**: `http://your-domain.com/chatbot`
- **Widget Demo**: `http://your-domain.com/widget-demo`
- **Integration Example**: `http://your-domain.com/demo`
- **Widget Script**: `http://your-domain.com/widget/widget.js`
- **API Endpoint**: `http://your-domain.com/api/chatbot`

## 🔒 Security

- All communications use HTTPS
- CORS configured for cross-origin requests
- No sensitive data stored in widget
- Secure API integration

## 🐛 Troubleshooting

### Widget Not Appearing

1. Check that the script is loaded correctly
2. Verify `apiUrl` is correct
3. Check browser console for errors
4. Ensure CORS is configured on backend

### API Errors

1. Verify backend is running
2. Check API endpoint is accessible
3. Verify CORS settings
4. Check network tab in browser dev tools

### Styling Issues

1. Check z-index conflicts
2. Verify CSS is not being overridden
3. Check for conflicting styles on your page

## 📞 Support

For integration help or issues:
- Check the demo page: `/widget-demo`
- Review the API documentation
- Check browser console for errors

## 🚀 Next Steps

1. **Test Locally**: Start with `http://localhost:5000/widget-demo`
2. **Customize**: Adjust colors and messaging to match your brand
3. **Deploy**: Add to your production website
4. **Monitor**: Track usage and user interactions

---

**Happy Integrating! 🎉**
