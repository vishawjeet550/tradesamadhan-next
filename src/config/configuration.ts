export default () => ({
  // Application
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '8000', 10),
  backendUrl: process.env.BACKEND_URL || 'http://localhost:8000',
  allowedOrigins: process.env.ALLOWED_ORIGINS || 'http://localhost:3000',

  // Database
  database: {
    url: process.env.DATABASE_URL,
  },

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET_KEY || 'default-secret-change-me',
    accessTokenExpireMinutes: parseInt(process.env.JWT_ACCESS_TOKEN_EXPIRE_MINUTES || '1440', 10),
    refreshTokenExpireDays: parseInt(process.env.JWT_REFRESH_TOKEN_EXPIRE_DAYS || '30', 10),
  },

  // Google OAuth
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI,
  },

  // Brokers
  kite: {
    apiKey: process.env.KITE_API_KEY,
    apiSecret: process.env.KITE_API_SECRET,
    redirectUrl: process.env.KITE_REDIRECT_URL,
  },
  dhan: {
    clientId: process.env.DHAN_CLIENT_ID,
    apiKey: process.env.DHAN_API_KEY,
    apiSecret: process.env.DHAN_API_SECRET,
    redirectUrl: process.env.DHAN_REDIRECT_URL,
  },
  upstox: {
    apiKey: process.env.UPSTOX_API_KEY,
    apiSecret: process.env.UPSTOX_API_SECRET,
    redirectUrl: process.env.UPSTOX_REDIRECT_URL,
  },

  // Razorpay
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
  },

  // Gemini AI
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
  },

  // Email
  email: {
    host: process.env.EMAIL_SMTP_HOST,
    port: parseInt(process.env.EMAIL_SMTP_PORT || '465', 10),
    username: process.env.EMAIL_USERNAME,
    password: process.env.EMAIL_PASSWORD,
  },

  // Redis
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379/0',
  },
});
