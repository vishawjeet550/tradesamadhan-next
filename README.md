# TradeSamadhan NestJS Backend

A comprehensive trading platform backend built with NestJS, providing API endpoints for strategy creation, backtesting, broker integration, and more.

## Features

- **Authentication**: JWT-based auth with Google OAuth and OTP verification
- **Strategy Management**: Create, update, and manage trading strategies
- **Backtesting**: Run historical backtests with yfinance market data
- **Broker Integration**: Connect with Kite (Zerodha), Dhan, and Upstox
- **Subscription Management**: Razorpay-powered payment and subscription system
- **AlgoX AI**: AI-powered trading assistant using Google Gemini
- **Real-time Notifications**: WebSocket-based notification system
- **Support System**: Ticket management and contact form

## Tech Stack

- **Framework**: NestJS 10
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: Passport.js with JWT
- **Market Data**: yahoo-finance2
- **Payments**: Razorpay
- **AI**: Google Gemini
- **WebSockets**: Socket.io
- **Documentation**: Swagger/OpenAPI

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database (or Neon serverless)
- npm or yarn

### Installation

1. Clone the repository and navigate to the project:

```bash
cd tradesamadhan-nestjs
```

2. Install dependencies:

```bash
npm install
```

3. Set up environment variables:

```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Generate Prisma client:

```bash
npm run prisma:generate
```

5. Run database migrations:

```bash
npm run prisma:migrate
```

### Running the Application

```bash
# Development
npm run start:dev

# Production build
npm run build
npm run start:prod
```

### API Documentation

Once running, access Swagger docs at: `http://localhost:8000/docs`

## Project Structure

```
src/
├── main.ts                    # Application entry point
├── app.module.ts              # Root module
├── config/                    # Configuration
├── common/                    # Shared utilities
│   ├── decorators/           # Custom decorators
│   ├── filters/              # Exception filters
│   ├── guards/               # Auth guards
│   └── interceptors/         # Response transformers
├── prisma/                    # Database service
└── modules/
    ├── auth/                  # Authentication
    ├── strategy/              # Strategy management
    ├── backtest/              # Backtesting engine
    ├── subscription/          # Payments & subscriptions
    ├── broker/                # Broker integrations
    ├── algox/                 # AI assistant
    ├── notification/          # Real-time notifications
    ├── support/               # Support tickets
    └── market-data/           # Market data service
```

## API Endpoints

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login
- `POST /api/v1/auth/google/login` - Google OAuth login
- `POST /api/v1/auth/otp/send` - Send OTP
- `POST /api/v1/auth/otp/verify` - Verify OTP
- `POST /api/v1/auth/refresh` - Refresh token
- `GET /api/v1/auth/me` - Get current user

### Strategies
- `GET /api/v1/strategies` - List strategies
- `POST /api/v1/strategies` - Create strategy
- `GET /api/v1/strategies/:id` - Get strategy
- `PUT /api/v1/strategies/:id` - Update strategy
- `DELETE /api/v1/strategies/:id` - Delete strategy

### Backtesting
- `POST /api/v1/backtesting/start` - Start backtest
- `GET /api/v1/backtesting/runs` - List backtest runs
- `GET /api/v1/backtesting/runs/:id` - Get backtest result
- `GET /api/v1/backtesting/runs/:id/trades` - Get backtest trades

### Subscription
- `GET /api/v1/subscription/plans` - List plans
- `POST /api/v1/subscription/create-order` - Create payment order
- `POST /api/v1/subscription/verify-payment` - Verify payment
- `GET /api/v1/subscription/current` - Get current subscription

### Brokers
- `GET /api/v1/brokers/supported` - List supported brokers
- `GET /api/v1/brokers/connect/:broker` - Get broker login URL
- `GET /api/v1/brokers/connected` - List connected brokers
- `DELETE /api/v1/brokers/disconnect/:broker` - Disconnect broker

### AlgoX AI
- `POST /api/v1/algox/chat` - Chat with AI
- `GET /api/v1/algox/conversations` - List conversations
- `POST /api/v1/algox/strategy-idea` - Generate strategy idea

### Notifications
- `GET /api/v1/notifications` - Get notifications
- `PUT /api/v1/notifications/:id/read` - Mark as read
- `POST /api/v1/notifications/mark-all-read` - Mark all as read

### Support
- `POST /api/v1/support/contact` - Submit contact form
- `POST /api/v1/support/tickets` - Create support ticket
- `GET /api/v1/support/tickets` - List tickets

## Environment Variables

See `.env.example` for all required environment variables.

Key configurations:
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET_KEY` - JWT signing secret
- `GOOGLE_CLIENT_ID/SECRET` - Google OAuth credentials
- `KITE_API_KEY/SECRET` - Zerodha Kite credentials
- `DHAN_*` - Dhan broker credentials
- `UPSTOX_*` - Upstox broker credentials
- `RAZORPAY_*` - Razorpay payment credentials
- `GEMINI_API_KEY` - Google Gemini API key

## License

MIT
