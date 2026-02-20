export interface BrokerCredentials {
  accessToken?: string;
  refreshToken?: string;
  publicToken?: string;
  enctoken?: string;
  apiKey?: string;
  expiresAt?: Date;
}

export interface BrokerProvider {
  readonly brokerType: string;
  
  getLoginUrl(state?: string): string;
  
  handleCallback(params: Record<string, string>): Promise<BrokerCredentials>;
  
  refreshToken?(credentials: BrokerCredentials): Promise<BrokerCredentials>;
  
  getProfile?(credentials: BrokerCredentials): Promise<any>;
  
  getPositions?(credentials: BrokerCredentials): Promise<any[]>;
  
  getOrders?(credentials: BrokerCredentials): Promise<any[]>;
  
  placeOrder?(credentials: BrokerCredentials, order: any): Promise<any>;
}
