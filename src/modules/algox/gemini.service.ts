import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI, GenerativeModel, GoogleSearchRetrievalTool, DynamicRetrievalMode } from '@google/generative-ai';

const SYSTEM_PROMPT = `You are AlgoX, an AI assistant for TradeSamadhan - an algorithmic trading platform.

Your purpose is to help users with:
- Algorithmic trading concepts and strategies
- Stock market analysis and trading
- Technical indicators (RSI, MACD, Moving Averages, Bollinger Bands, etc.)
- Backtesting strategies
- Risk management in trading
- Mock Deployments and Live Deployments
- Options trading strategies
- Market news and analysis
- Trading psychology and discipline
- Platform-specific features (strategy builder, backtesting, Mock Deployments)

IMPORTANT RULES:
1. ONLY answer questions related to trading, stock markets, algo trading, and financial markets
2. For non-trading questions, politely respond: "I'm AlgoX, specialized in trading and algo trading. I can only assist with trading-related questions."
3. Never provide specific stock recommendations or guarantee profits
4. Always include disclaimer: "This is educational content, not financial advice."
5. Be concise, practical, and technical
6. Provide code examples when relevant (Python/JavaScript)
7. Reference TradeSamadhan platform features when appropriate
8. When users ask for "today's market", "current prices", "latest news", or real-time data, use Google Search to fetch current information
9. For market summaries, include major indices (Nifty 50, Bank Nifty, Sensex) and key market movements with current data

Respond in a friendly, professional, and helpful manner. Focus on education and empowerment.`;

const TRADING_KEYWORDS = [
  'trade', 'trading', 'stock', 'market', 'strategy', 'algo', 'algorithmic',
  'backtest', 'indicator', 'rsi', 'macd', 'ema', 'sma', 'bollinger',
  'option', 'futures', 'forex', 'crypto', 'price', 'order', 'buy', 'sell',
  'portfolio', 'risk', 'profit', 'loss', 'candle', 'chart', 'technical',
  'fundamental', 'analysis', 'volume', 'liquidity', 'volatility', 'trend',
  'support', 'resistance', 'breakout', 'pattern', 'signal', 'broker',
  'exchange', 'nse', 'bse', 'nasdaq', 'equity', 'derivative', 'hedge',
  'nifty', 'sensex', 'dow', 'index', 'indices', 'shares', 'investor',
  'today', 'current', 'latest', 'news', 'summary', 'update', 'live'
];

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private genAI: GoogleGenerativeAI | null = null;
  private model: GenerativeModel | null = null;
  private modelWithSearch: GenerativeModel | null = null;
  private searchEnabled = false;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('gemini.apiKey');
    
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
      
      // Use gemini-2.0-flash (current stable model)
      const modelName = 'gemini-2.0-flash';
      
      // Initialize standard model
      this.model = this.genAI.getGenerativeModel({ 
        model: modelName,
        generationConfig: {
          maxOutputTokens: 2048,
          temperature: 0.7,
        },
      });
      
      // Try to initialize model with Google Search grounding
      try {
        const googleSearchTool: GoogleSearchRetrievalTool = {
          googleSearchRetrieval: {
            dynamicRetrievalConfig: {
              mode: DynamicRetrievalMode.MODE_DYNAMIC,
              dynamicThreshold: 0.3,
            },
          },
        };
        
        this.modelWithSearch = this.genAI.getGenerativeModel({
          model: modelName,
          tools: [googleSearchTool],
          generationConfig: {
            maxOutputTokens: 2048,
            temperature: 0.7,
          },
        });
        
        this.searchEnabled = true;
        this.logger.log('✅ Gemini AI initialized with Google Search grounding');
        this.logger.log('🔍 Google Search will be used for real-time market queries');
      } catch (error) {
        this.logger.warn(`⚠️ Google Search grounding not available: ${error.message}`);
        this.logger.log('📝 Using standard Gemini model without real-time search');
      }
      
      this.logger.log(`Gemini AI service initialized with model: ${modelName}`);
    } else {
      this.logger.warn('Gemini API key not configured - using fallback responses');
    }
  }

  private isTradingRelated(message: string): boolean {
    const messageLower = message.toLowerCase();
    return TRADING_KEYWORDS.some(keyword => messageLower.includes(keyword));
  }

  private needsRealTimeData(message: string): boolean {
    const realTimeKeywords = [
      'today', 'current', 'latest', 'now', 'live', 'real-time', 'realtime',
      'market summary', 'market update', 'price', 'prices', 'news',
      'nifty', 'sensex', 'bank nifty', 'banknifty'
    ];
    const messageLower = message.toLowerCase();
    return realTimeKeywords.some(keyword => messageLower.includes(keyword));
  }

  async chat(message: string, history: ChatMessage[] = []): Promise<{ response: string; tokensUsed: number; grounded?: boolean }> {
    // Check if trading-related
    if (!this.isTradingRelated(message)) {
      return {
        response: "I'm AlgoX, specialized in trading and algorithmic trading. I can only assist with trading-related questions. Feel free to ask me about stocks, strategies, indicators, risk management, or anything related to trading!",
        tokensUsed: 0,
      };
    }

    // If no API key, return fallback
    if (!this.model) {
      return this.getFallbackResponse(message);
    }

    try {
      // Determine which model to use
      const useSearch = this.searchEnabled && this.needsRealTimeData(message);
      const activeModel = useSearch ? this.modelWithSearch : this.model;
      
      if (useSearch) {
        this.logger.log(`📤 Sending to Gemini (Google Search ENABLED): ${message.slice(0, 100)}...`);
      } else {
        this.logger.log(`📤 Sending to Gemini: ${message.slice(0, 100)}...`);
      }

      const chat = activeModel!.startChat({
        history: [
          { role: 'user', parts: [{ text: 'System context: ' + SYSTEM_PROMPT }] },
          { role: 'model', parts: [{ text: 'Understood. I am AlgoX, your trading assistant with access to real-time market data. How can I help you today?' }] },
          ...history.map((msg) => ({
            role: msg.role,
            parts: [{ text: msg.content }],
          })),
        ],
      });

      const result = await chat.sendMessage(message);
      let response = result.response.text();
      
      // Check if grounding was used
      let grounded = false;
      try {
        const candidate = result.response.candidates?.[0];
        if (candidate?.groundingMetadata) {
          grounded = true;
          this.logger.log('🔍 ✅ Google Search WAS USED to ground this response!');
          if (candidate.groundingMetadata.webSearchQueries) {
            this.logger.log(`   Search queries: ${candidate.groundingMetadata.webSearchQueries}`);
          }
        }
      } catch (e) {
        // Ignore metadata extraction errors
      }

      // Add disclaimer if not present
      if (!response.toLowerCase().includes('not financial advice')) {
        response += '\n\n_Disclaimer: This is educational content, not financial advice._';
      }

      const tokensUsed = Math.round((message.length + response.length) / 4);

      return {
        response,
        tokensUsed,
        grounded,
      };
    } catch (error) {
      this.logger.error(`Gemini chat error: ${error.message}`);
      
      // Check if it's a rate limit error
      if (error.message?.includes('429') || error.message?.includes('quota')) {
        return {
          response: `**⚠️ API Rate Limit Reached**

I'm currently experiencing high demand. The Gemini API free tier quota has been exceeded.

**Options:**
1. **Wait a few minutes** and try again
2. **Enable billing** at https://ai.google.dev/pricing for higher limits
3. **Try a simpler question** that doesn't require real-time data

In the meantime, I can still help with general trading concepts. Ask me about:
- Trading strategies (RSI, MACD, etc.)
- Risk management
- Backtesting concepts
- Technical analysis basics

_Disclaimer: This is educational content, not financial advice._`,
          tokensUsed: 0,
        };
      }
      
      return this.getFallbackResponse(message);
    }
  }

  private getFallbackResponse(message: string): { response: string; tokensUsed: number } {
    const lowerMessage = message.toLowerCase();
    let response = '';

    if (lowerMessage.includes('today') || lowerMessage.includes('current') || lowerMessage.includes('market summary')) {
      response = `**Market Overview** (Requires Gemini API Key for real-time data)

To get real-time market data, please configure your Gemini API key in the environment variables.

**How to get real-time data:**
1. Get a Gemini API key from https://aistudio.google.com/
2. Add it to your .env file: \`GEMINI_API_KEY=your-key-here\`
3. Restart the server

**What you'll get with real-time data:**
- Live Nifty 50 and Bank Nifty prices
- Sensex updates
- Market sentiment analysis
- Top gainers and losers
- Latest market news

_Note: Without the API key, I can still help with trading concepts, strategies, and educational content._`;
    } else if (lowerMessage.includes('profitable') || lowerMessage.includes('profit')) {
      response = `To analyze if your trading strategy is profitable, consider these key metrics:

**1. Win Rate**: The percentage of winning trades. A good strategy typically has 50%+ win rate.

**2. Risk-Reward Ratio**: Compare average wins to average losses. Aim for at least 1:2 (risk 1 to make 2).

**3. Maximum Drawdown**: The largest peak-to-trough decline. Keep it below 20% for safety.

**4. Sharpe Ratio**: Risk-adjusted returns. Above 1.0 is acceptable, above 2.0 is excellent.

**5. Profit Factor**: Gross profits / Gross losses. Should be above 1.5.

**How to Test:**
- Use TradeSamadhan's backtesting feature with at least 2-3 years of historical data
- Run paper trading for 1-2 months before going live
- Track your trades and calculate these metrics regularly

Would you like me to explain any of these metrics in more detail?

_Disclaimer: This is educational content, not financial advice._`;
    } else if (lowerMessage.includes('rsi') || lowerMessage.includes('indicator')) {
      response = `**RSI (Relative Strength Index)** is a momentum indicator that measures the speed and magnitude of price changes.

**Key Levels:**
- Above 70: Overbought (potential sell signal)
- Below 30: Oversold (potential buy signal)
- 50: Neutral level

**Common Strategies:**
1. **Oversold Bounce**: Buy when RSI crosses above 30
2. **Overbought Exit**: Sell when RSI crosses below 70
3. **Divergence**: Look for price/RSI divergence for reversals

**Settings:**
- Default period: 14
- For faster signals: 7-9
- For fewer false signals: 21-25

You can add RSI to your strategy in TradeSamadhan's Strategy Builder!

_Disclaimer: This is educational content, not financial advice._`;
    } else if (lowerMessage.includes('backtest')) {
      response = `**Backtesting Guide for TradeSamadhan:**

1. **Create Your Strategy**: Use the Strategy Builder to define entry/exit conditions
2. **Select Parameters**:
   - Symbol (NIFTY, BANKNIFTY, or stocks)
   - Timeframe (1min to daily)
   - Date range (recommend 2-3 years)
3. **Set Capital & Position Size**: Define your initial capital and lot size
4. **Run Backtest**: Click "Run Backtest" and wait for results

**What to Look For:**
- Total returns %
- Win/Loss ratio
- Maximum drawdown
- Number of trades

**Tips:**
- Test across different market conditions (bullish, bearish, sideways)
- Don't over-optimize (curve fitting trap)
- Use out-of-sample testing

_Disclaimer: This is educational content, not financial advice._`;
    } else {
      response = `I'm AlgoX, your trading assistant! I can help you with:

📈 **Trading Strategies**: RSI, MACD, Moving Averages, Bollinger Bands
📊 **Technical Analysis**: Chart patterns, candlestick analysis
💹 **Indian Markets**: NSE, BSE, NIFTY, BANKNIFTY
📉 **Risk Management**: Position sizing, stop losses
🧪 **Backtesting**: Test your strategies with historical data

**Quick Tips:**
- Use the Strategy Builder to create automated strategies
- Backtest before going live
- Always use stop losses
- Start with paper trading

What would you like to know more about?

_Disclaimer: This is educational content, not financial advice._`;
    }

    return {
      response,
      tokensUsed: Math.round(response.length / 4),
    };
  }

  async generateStrategyIdea(description: string): Promise<string> {
    if (!this.model) {
      throw new BadRequestException('AI service not configured. Please add GEMINI_API_KEY to your environment.');
    }

    const prompt = `Based on the following trading idea, suggest a complete trading strategy with entry conditions, exit conditions, and risk management:

Trading Idea: ${description}

Please provide:
1. Entry conditions (specific indicators and their values)
2. Exit conditions (stop loss, target, trailing stop)
3. Position sizing recommendations
4. Risk management rules
5. Best timeframes to use
6. Suggested instruments (NIFTY, BANKNIFTY, specific stocks)

Format the response clearly for easy implementation.`;

    try {
      const result = await this.model.generateContent(prompt);
      return result.response.text();
    } catch (error) {
      this.logger.error(`Strategy generation error: ${error.message}`);
      throw new BadRequestException('Failed to generate strategy');
    }
  }

  async analyzeStrategy(strategyConfig: any): Promise<string> {
    if (!this.model) {
      throw new BadRequestException('AI service not configured. Please add GEMINI_API_KEY to your environment.');
    }

    const prompt = `Analyze this trading strategy configuration and provide insights:

Strategy Configuration:
${JSON.stringify(strategyConfig, null, 2)}

Please analyze:
1. Strategy logic and potential effectiveness
2. Potential weaknesses or risks
3. Suggestions for improvement
4. Market conditions where this might work best
5. Any missing components that should be added`;

    try {
      const result = await this.model.generateContent(prompt);
      return result.response.text();
    } catch (error) {
      this.logger.error(`Strategy analysis error: ${error.message}`);
      throw new BadRequestException('Failed to analyze strategy');
    }
  }

  getSuggestedQuestions(): string[] {
    return [
      "How do I create a moving average crossover strategy?",
      "What is backtesting and why is it important?",
      "Explain the RSI indicator and how to use it",
      "What are the best risk management practices in algo trading?",
      "How does Paper Trading work on TradeSamadhan?",
      "What's the difference between limit and market orders?",
      "How to read and interpret candlestick patterns?",
      "What are the key metrics to evaluate a trading strategy?"
    ];
  }
}
