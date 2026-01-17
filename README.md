# Document Signing Chatbot

A comprehensive document signing solution that combines an intelligent chatbot interface with DocuSeal integration for seamless policy document creation and signing workflows.

## 🚀 Features

### Core Functionality
- **Interactive Chatbot**: Conversational interface for policy requests
- **Document Generation**: Automatic DocuSeal document creation
- **Digital Signing**: Integrated e-signature workflow
- **Client Management**: Comprehensive client tracking and analytics
- **Webhook Processing**: Real-time document completion handling

### Advanced Features
- **Embeddable Widget**: Deploy anywhere with simple script inclusion
- **Comprehensive Analytics**: Track conversion rates, completion times, and user behavior
- **Event Tracking**: Complete audit trail of all user interactions
- **Multi-theme Support**: Customizable appearance for brand consistency
- **Responsive Design**: Works on desktop, tablet, and mobile devices

## 📋 Table of Contents

- [Installation](#installation)
- [Configuration](#configuration)
- [API Documentation](#api-documentation)
- [Widget Integration](#widget-integration)
- [Development](#development)
- [Deployment](#deployment)
- [Contributing](#contributing)

## 🛠 Installation

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud)
- DocuSeal instance (local or cloud)

### Quick Start

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd document-signing-chatbot
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Access the application**
   - API: `http://localhost:5000`
   - Widget Demo: `http://localhost:5000/demo`
   - Health Check: `http://localhost:5000/health`

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
DB_URL=mongodb://localhost:27017/chatbot-db
# Or for MongoDB Atlas:
# DB_URL=mongodb+srv://username:password@cluster.mongodb.net/database

# DocuSeal Configuration
DOCUSEAL_API_URL=https://api.docuseal.com
# Or for local DocuSeal:
# DOCUSEAL_API_URL=http://localhost:3000

DOCUSEAL_API_KEY=your_docuseal_api_key
DOCUSEAL_TEMPLATE_ID=your_template_id

# AWS S3 Configuration (for document storage)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
S3_BUCKET_NAME=your-bucket-name

# Email Configuration (for notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
FROM_EMAIL=your_email@gmail.com

# Security (optional)
ALLOWED_ORIGINS=https://yourdomain.com,https://anotherdomain.com
```

### DocuSeal Setup

1. **Create DocuSeal Account**
   - Sign up at [DocuSeal.com](https://docuseal.com)
   - Or set up local instance

2. **Create Template**
   - Design your policy document template
   - Add signature fields and form fields
   - Note the template ID

3. **Get API Key**
   - Generate API key from DocuSeal dashboard
   - Add to environment variables

## 📚 API Documentation

### Base URL
```
http://localhost:5000/api/chatbot
```

### Endpoints

#### Chatbot Endpoints

**Start Conversation**
```http
GET /start
```
Returns initial chatbot options.

**Submit User Details**
```http
POST /collect
Content-Type: application/json

{
  "option": "create|update|claim",
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+1234567890"
}
```

**Get Client Status**
```http
GET /status/:clientId
```

**DocuSeal Webhook**
```http
POST /webhooks/docuseal
Content-Type: application/json

{
  "submission_id": "123",
  "status": "completed",
  "document_url": "https://..."
}
```

#### Admin Endpoints

**Get All Clients**
```http
GET /clients?page=1&limit=50&status=completed
```

**Get Analytics**
```http
GET /analytics?startDate=2024-01-01&endDate=2024-12-31
```

**Get Client Events**
```http
GET /events/:clientId
```

### Response Format

**Success Response**
```json
{
  "message": "Thanks John. Use the link below to sign...",
  "clientId": "POL-1234567890-ABC123",
  "signingLink": "https://docuseal.com/s/xyz123",
  "docusealId": "ds_123456",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "trackingInfo": {
    "status": "awaiting_signature",
    "stepsCompleted": 3,
    "nextStep": "document_signing"
  }
}
```

**Error Response**
```json
{
  "error": "Failed to process request",
  "details": "Validation error message"
}
```

## 🎨 Widget Integration

### Basic Integration

Add to any website with two lines of code:

```html
<!-- Configure the widget -->
<script>
  window.ChatbotConfig = {
    apiUrl: 'https://your-api-domain.com/api/chatbot',
    theme: 'default',
    position: 'bottom-right',
    title: 'Policy Assistant'
  };
</script>

<!-- Load the widget -->
<script src="https://your-domain.com/widget/embed.js"></script>
```

### Advanced Configuration

```html
<script>
  window.ChatbotConfig = {
    // Required
    apiUrl: 'https://your-api-domain.com/api/chatbot',
    
    // Appearance
    theme: 'default', // 'default', 'dark', 'minimal'
    position: 'bottom-right', // 'bottom-right', 'bottom-left'
    primaryColor: '#007bff',
    backgroundColor: '#ffffff',
    textColor: '#333333',
    
    // Behavior
    autoOpen: false, // Auto-open chat on page load
    title: 'Policy Assistant',
    subtitle: 'Get help with your policy needs',
    
    // Advanced
    allowedOrigins: ['https://yourdomain.com'],
    sessionTimeout: 30 // minutes
  };
</script>
<script src="https://your-domain.com/widget/embed.js"></script>
```

### Widget API

Access widget programmatically:

```javascript
// Open/close widget
ChatbotWidget.open();
ChatbotWidget.close();
ChatbotWidget.toggle();

// Add custom messages
ChatbotWidget.addMessage('Hello from the website!', 'bot');

// Get conversation history
const history = ChatbotWidget.getHistory();

// Get configuration
const config = ChatbotWidget.getConfig();
```

### Styling Themes

**Default Theme**
- Clean, professional appearance
- Blue primary color
- Suitable for most business websites

**Dark Theme**
- Dark background with light text
- Perfect for modern, tech-focused sites
- Reduced eye strain in low-light conditions

**Minimal Theme**
- Simplified interface
- Reduced visual elements
- Fast loading and lightweight

## 🔧 Development

### Project Structure

```
├── src/
│   ├── controllers/          # Request handlers
│   ├── services/            # Business logic
│   ├── models/              # Database schemas
│   ├── routes/              # API routes
│   ├── middleware/          # Custom middleware
│   ├── config/              # Configuration files
│   └── utils/               # Utility functions
├── chatbot-widget/          # Widget files
│   ├── embed.js            # Embeddable widget
│   ├── script.js           # Standalone widget
│   ├── style.css           # Widget styles
│   └── index.html          # Demo page
├── tests/                   # Test files
└── docs/                    # Documentation
```

### Available Scripts

```bash
# Development
npm run dev          # Start development server with hot reload
npm run start        # Start production server
npm run test         # Run test suite
npm run test:watch   # Run tests in watch mode

# Code Quality
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint issues
npm run format       # Format code with Prettier

# Database
npm run db:migrate   # Run database migrations
npm run db:seed      # Seed database with sample data
```

### Adding New Features

1. **Create API Endpoint**
   ```javascript
   // src/controllers/feature.controller.js
   exports.newFeature = async (req, res) => {
     // Implementation
   };
   ```

2. **Add Business Logic**
   ```javascript
   // src/services/feature.service.js
   exports.processFeature = async (data) => {
     // Implementation
   };
   ```

3. **Define Routes**
   ```javascript
   // src/routes/feature.routes.js
   router.post('/feature', featureController.newFeature);
   ```

4. **Add Tests**
   ```javascript
   // tests/feature.test.js
   describe('Feature', () => {
     it('should work correctly', () => {
       // Test implementation
     });
   });
   ```

## 🚀 Deployment

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Configure production database
- [ ] Set up SSL certificates
- [ ] Configure CORS origins
- [ ] Set up monitoring and logging
- [ ] Configure backup strategy
- [ ] Set up CI/CD pipeline

### Docker Deployment

```dockerfile
# Dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

```yaml
# docker-compose.yml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "5000:5000"
    environment:
      - NODE_ENV=production
      - DB_URL=mongodb://mongo:27017/chatbot
    depends_on:
      - mongo
  
  mongo:
    image: mongo:5
    volumes:
      - mongo_data:/data/db
    
volumes:
  mongo_data:
```

### Cloud Deployment

**Heroku**
```bash
# Install Heroku CLI
heroku create your-app-name
heroku config:set NODE_ENV=production
heroku config:set DB_URL=your_mongodb_url
git push heroku main
```

**AWS/DigitalOcean**
- Use PM2 for process management
- Set up reverse proxy with Nginx
- Configure SSL with Let's Encrypt
- Set up monitoring with CloudWatch/Datadog

## 📊 Analytics & Monitoring

### Built-in Analytics

Access comprehensive analytics via API:

```javascript
// Get analytics data
const analytics = await fetch('/api/chatbot/analytics?startDate=2024-01-01');
const data = await analytics.json();

console.log(data.analytics);
// {
//   totalClients: 1250,
//   completedClients: 1100,
//   completionRate: 88,
//   averageTimeToComplete: 4.5, // minutes
//   optionStats: { create: 800, update: 300, claim: 150 },
//   deviceStats: { desktop: 750, mobile: 500 },
//   browserStats: { chrome: 600, safari: 400, firefox: 250 }
// }
```

### Key Metrics

- **Conversion Rate**: Percentage of users who complete signing
- **Time to Complete**: Average time from start to document signing
- **Popular Options**: Most requested policy types
- **Device/Browser Analytics**: User technology preferences
- **Error Tracking**: Failed requests and common issues

### Monitoring Setup

**Health Checks**
```bash
curl http://localhost:5000/health
# Returns: {"status":"OK","timestamp":"...","version":"1.0.0"}
```

**Logging**
- All requests are logged with timestamps
- Error tracking with stack traces
- Performance metrics collection

## 🔒 Security

### Best Practices Implemented

- **Input Validation**: All user inputs are validated and sanitized
- **CORS Protection**: Configurable allowed origins
- **Rate Limiting**: Prevents API abuse
- **Webhook Verification**: DocuSeal webhook signature validation
- **Data Encryption**: Sensitive data encrypted in transit and at rest
- **Environment Variables**: Secrets stored securely

### Security Headers

```javascript
// Automatically added security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"]
    }
  }
}));
```

## 🤝 Contributing

### Development Setup

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Make changes and add tests
4. Commit changes: `git commit -m 'Add amazing feature'`
5. Push to branch: `git push origin feature/amazing-feature`
6. Open Pull Request

### Code Standards

- Use ESLint configuration provided
- Write tests for new features
- Follow conventional commit messages
- Update documentation for API changes

### Reporting Issues

Please use GitHub Issues with:
- Clear description of the problem
- Steps to reproduce
- Expected vs actual behavior
- Environment details (Node.js version, OS, etc.)

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

### Documentation
- [API Reference](docs/api.md)
- [Widget Guide](docs/widget.md)
- [Deployment Guide](docs/deployment.md)

### Community
- [GitHub Discussions](https://github.com/your-repo/discussions)
- [Stack Overflow](https://stackoverflow.com/questions/tagged/document-signing-chatbot)

### Commercial Support
For enterprise support, custom development, or consulting services, contact [your-email@domain.com](mailto:your-email@domain.com).

---

**Made with ❤️ for seamless document signing workflows**