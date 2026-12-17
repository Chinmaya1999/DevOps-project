const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const http = require('http');
require('dotenv').config();
const { sanitizeInput, assertSecureConfig } = require('./middleware/security');
assertSecureConfig();

const authRoutes = require('./routes/auth');
const generateRoutes = require('./routes/generate');
const historyRoutes = require('./routes/history');
const validateRoutes = require('./routes/validate');
const devOpsDocRoutes = require('./routes/devOpsDoc');
const adminRoutes = require('./routes/admin');
const terraformTemplateRoutes = require('./routes/terraformTemplate');
const resourceRoutes = require('./routes/resources');
const githubRoutes = require('./routes/github');
const visionRoutes = require('./routes/vision');
const deploymentRoutes = require('./routes/deployment');
const dockerHubRoutes = require('./routes/dockerHub');
const deploymentManagementRoutes = require('./routes/deploymentManagement');
const paymentRoutes = require('./routes/payment');
const contactRoutes = require('./routes/contact');
const chatRoutes = require('./routes/chat');
const blogRoutes = require('./routes/blog');
const costAnalysisRoutes = require('./routes/costAnalysis');
const toolsRoutes = require('./routes/tools');
const learnRoutes = require('./routes/learn');
const sandboxRoutes = require('./routes/sandbox');
const sandboxManager = require('./services/sandbox/sandboxManager');
const { auth } = require('./middleware/auth');
const { requireFeature } = require('./middleware/subscription');
const { initializeSocket } = require('./socket');

const app = express();
// Needed behind nginx / a load balancer so rate limits key on the real client IP (set TRUST_PROXY=1)
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
app.disable('x-powered-by');
const server = http.createServer(app);
initializeSocket(server);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    // This server returns JSON and images only; it never needs to execute scripts
    directives: { defaultSrc: ["'none'"], imgSrc: ["'self'", 'data:'], frameAncestors: ["'none'"] }
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  frameguard: { action: 'deny' },
  xssFilter: true
}));

// CORS configuration - Allow multiple origins
const allowedOrigins = [
  'https://deploydojo.online',
  'https://deploydojo.online',
  'https://www.deploydojo.online',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'https://api.deploydojo.online',
  'http://localhost:5001'
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log('Blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Accept',
    'Authorization',
    'Cache-Control',
    'Content-Type',
    'DNT',
    'If-Modified-Since',
    'Keep-Alive',
    'Origin',
    'User-Agent',
    'X-Requested-With',
    'X-CSRF-Token',
    'X-GitHub-Token',
    'X-DockerHub-Pat',
    'X-Anonymous-User-Id'
  ],
  exposedHeaders: ['Content-Length', 'X-Kuma-Revision', 'Set-Cookie'],
  maxAge: 86400 // Cache preflight response for 24 hours
}));

// Handle preflight requests
app.options('*', cors());

// Lightweight health endpoint for load balancers / Kubernetes probes
app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// Rate limiting - increased limits for production
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // per IP per window
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

app.use(limiter);

// Body parser middleware
app.use(express.json({
  limit: '2mb',
  // keep the exact bytes for webhook signature verification
  verify: (req, res, buf) => { if (req.originalUrl.startsWith('/api/payment/cashfree/webhook')) req.rawBody = buf; }
}));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());
app.use(sanitizeInput);

// Serve static files for payment screenshots with CORS headers
// Payment screenshots contain personal financial data: never served statically (see /api/payment/screenshot/:file)
app.use('/uploads/payments', (req, res) => res.status(404).end());

app.use('/uploads', (req, res, next) => {
  if (allowedOrigins.includes(req.headers.origin)) res.header('Access-Control-Allow-Origin', req.headers.origin);
  res.header('Cross-Origin-Resource-Policy', 'cross-origin');
  res.header('Access-Control-Allow-Methods', 'GET');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
}, express.static('uploads'));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://mongodb:27017/mernapp', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected successfully'))
.catch((err) => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/generate', generateRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/validate', validateRoutes);
app.use('/api/devops-docs', devOpsDocRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/terraform-templates', terraformTemplateRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/github', githubRoutes);
app.use('/api/vision', auth, requireFeature('vision'), visionRoutes);
app.use('/api/deployment', auth, requireFeature('deployments'), deploymentRoutes);
app.use('/api/dockerhub', dockerHubRoutes);
// Existing deployments can always be listed / viewed / deleted; operating them (SSH actions) needs Pro
const viewOrDelete = (req, res, next) => {
  const isList = req.method === 'GET' && /^\/?$/.test(req.path);
  const isOne = (req.method === 'GET' || req.method === 'DELETE') && /^\/[^/]+\/?$/.test(req.path);
  return isList || isOne ? next() : requireFeature('deployments')(req, res, next);
};
app.use('/api/deployments', auth, viewOrDelete, deploymentManagementRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/news', require('./routes/news'));
app.use('/api/cost-analysis', auth, requireFeature('costAnalysis'), costAnalysisRoutes);
app.use('/api/tools', toolsRoutes);
app.use('/api/learn', learnRoutes);
app.use('/api/sandbox', sandboxRoutes);

// Daily DevOps news: fetched once the database is up, then every 6 hours
if (process.env.NODE_ENV !== 'test' && process.env.NEWS_FEED_ENABLED !== 'false') {
  require('mongoose').connection.once('open', require('./services/newsFeed').startNewsSchedule);
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    message: 'DevOps Pipeline Generator API is running',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error details:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    origin: req.headers.origin
  });
  res.status(500).json({ 
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const PORT = process.env.PORT || 5001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

// Throw away every learner sandbox on shutdown so no container is left running
const stopSandboxes = () => sandboxManager.shutdown().finally(() => process.exit(0));
process.on('SIGTERM', stopSandboxes);
process.on('SIGINT', stopSandboxes);
