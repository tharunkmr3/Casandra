// Tremendous API Integration
// Documentation: https://developers.tremendous.com/reference/core-api-overview

interface TremendousConfig {
  apiKey: string;
  environment: "sandbox" | "production";
  fundingSourceId: string;
}

interface TremendousProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  min_value: { currency: string; amount: number };
  max_value: { currency: string; amount: number };
  countries: string[];
  images: { url: string }[];
}

interface TremendousOrder {
  id: string;
  status: "PENDING" | "APPROVED" | "CANCELED" | "FAILED";
  payment: {
    amount: { currency: string; value: number };
  };
  rewards: {
    id: string;
    delivery: {
      method: string;
      status: string;
      link?: string;
    };
    recipient: {
      name: string;
      email: string;
    };
    value: { currency: string; denomination: number };
  }[];
  created_at: string;
}

interface CreateOrderParams {
  email: string;
  name: string;
  amount: number;
  currency: string;
  productId: string;
  externalId?: string;
}

class TremendousClient {
  private config: TremendousConfig;
  private baseUrl: string;

  constructor() {
    this.config = {
      apiKey: process.env.TREMENDOUS_API_KEY || "",
      environment: (process.env.TREMENDOUS_ENVIRONMENT as "sandbox" | "production") || "sandbox",
      fundingSourceId: process.env.TREMENDOUS_FUNDING_SOURCE_ID || "",
    };

    this.baseUrl = this.config.environment === "production"
      ? "https://www.tremendous.com/api/v2"
      : "https://testflight.tremendous.com/api/v2";
  }

  private async request<T>(
    method: "GET" | "POST",
    endpoint: string,
    body?: object
  ): Promise<{ success: boolean; data?: T; error?: string }> {
    if (!this.config.apiKey) {
      return { success: false, error: "Tremendous API key not configured" };
    }

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method,
        headers: {
          "Authorization": `Bearer ${this.config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.errors?.[0]?.message || "Request failed",
        };
      }

      return { success: true, data };
    } catch (error) {
      console.error("Tremendous API error:", error);
      return { success: false, error: "Failed to connect to Tremendous API" };
    }
  }

  async getProducts(currency: string = "USD"): Promise<{
    success: boolean;
    data?: TremendousProduct[];
    error?: string;
  }> {
    const result = await this.request<{ products: TremendousProduct[] }>(
      "GET",
      `/products?currency=${currency}`
    );

    if (result.success && result.data) {
      return { success: true, data: result.data.products };
    }

    return { success: false, error: result.error };
  }

  async createGiftCardOrder(params: CreateOrderParams): Promise<{
    success: boolean;
    data?: TremendousOrder;
    error?: string;
  }> {
    if (!this.config.fundingSourceId) {
      return { success: false, error: "Funding source not configured" };
    }

    const orderPayload = {
      payment: {
        funding_source_id: this.config.fundingSourceId,
      },
      reward: {
        value: {
          denomination: params.amount,
          currency_code: params.currency,
        },
        delivery: {
          method: "EMAIL",
        },
        recipient: {
          name: params.name,
          email: params.email,
        },
        products: [params.productId],
      },
      external_id: params.externalId,
    };

    const result = await this.request<{ order: TremendousOrder }>(
      "POST",
      "/orders",
      orderPayload
    );

    if (result.success && result.data) {
      return { success: true, data: result.data.order };
    }

    return { success: false, error: result.error };
  }

  async getOrder(orderId: string): Promise<{
    success: boolean;
    data?: TremendousOrder;
    error?: string;
  }> {
    const result = await this.request<{ order: TremendousOrder }>(
      "GET",
      `/orders/${orderId}`
    );

    if (result.success && result.data) {
      return { success: true, data: result.data.order };
    }

    return { success: false, error: result.error };
  }

  async getFundingSources(): Promise<{
    success: boolean;
    data?: { id: string; method: string; meta: object }[];
    error?: string;
  }> {
    const result = await this.request<{
      funding_sources: { id: string; method: string; meta: object }[];
    }>("GET", "/funding_sources");

    if (result.success && result.data) {
      return { success: true, data: result.data.funding_sources };
    }

    return { success: false, error: result.error };
  }

  isConfigured(): boolean {
    return !!(this.config.apiKey && this.config.fundingSourceId);
  }
}

// Export singleton instance
export const tremendousClient = new TremendousClient();

// Export types
export type { TremendousProduct, TremendousOrder, CreateOrderParams };
