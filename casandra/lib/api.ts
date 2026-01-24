// Detect if running in packaged Electron app
const isPackagedElectron = typeof window !== "undefined" &&
  !!(window as unknown as { electronAPI?: { platform?: string } }).electronAPI &&
  !window.location.href.includes("localhost");

// Use production API for packaged Electron, otherwise use env var or localhost
const API_BASE_URL = isPackagedElectron
  ? "https://api.casandra.cloud"
  : (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001");

export interface User {
  id: string;
  email: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  location?: string;
  company?: string;
  job_title?: string;
  bio?: string;
  avatar_url?: string;
  participation_enabled?: boolean;
  auto_share_info?: boolean;
}

export interface BankDetails {
  account_holder_name: string;
  bank_name: string;
  account_number_masked: string;
  routing_number_masked: string;
  updated_at: string;
}

export interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data?: {
    user?: User;
    session?: Session;
  };
  error?: string;
}

export interface CheckoutResponse {
  success: boolean;
  message: string;
  data?: {
    checkoutUrl: string;
    sessionId: string;
  };
  error?: string;
}

export interface EmailResponse {
  success: boolean;
  message: string;
  data?: {
    id: string;
  };
  error?: string;
}

// Product types
export interface Product {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  url: string | null;
  logo_url: string | null;
  status: "draft" | "active" | "archived";
  created_at: string;
  updated_at: string;
  total_studies?: number;
  active_studies?: number;
  total_responses?: number;
}

// Target audience types
export interface TargetAudienceMember {
  id: string;
  type: "group" | "participant" | "email";
  name: string;
  email?: string;
  color?: string;
  count?: number; // Number of members in a group
}

// User settings types
export interface UserSettings {
  id: string;
  user_id: string;
  email_logo_url: string | null;
  email_subject_template: string;
  email_body_template: string;
  default_reward_currency: string;
  created_at: string;
  updated_at: string;
}

// Published data snapshot for studies
export interface PublishedData {
  task_flow: { nodes: unknown[]; edges: unknown[] } | null;
  instructions: string | null;
  welcome_message: string | null;
  cover_type: "generative" | "media" | null;
  cover_image_url: string | null;
  intro_layout: "form" | "split" | "media" | null;
  background_seed: string | null;
}

// Study types
export interface Study {
  id: string;
  product_id: string;
  name: string;
  goal: string | null;
  instructions: string | null;
  welcome_message: string | null;
  background_seed: string | null;
  cover_type: "generative" | "media" | null;
  cover_image_url: string | null;
  intro_layout: "form" | "split" | "media" | null;
  status: "draft" | "active" | "ended" | "completed" | "archived";
  study_type: "survey" | "prototype" | "ab_test" | "media" | "combined";
  target_responses: number | null;
  end_date: string | null;
  reward_type: "cash" | "none";
  reward_amount: number | null;
  reward_currency: string;
  auto_approve_rewards: boolean;
  participant_group_id: string | null;
  target_audience: TargetAudienceMember[] | null;
  ask_for_availability: boolean;
  allow_anonymous_participation: boolean;
  email_subject: string | null;
  email_body: string | null;
  email_logo_type: "global" | "product" | "custom" | null;
  email_logo_url: string | null;
  recording_type: "none" | "session_replay" | "screen_recording";
  created_by: string;
  total_responses: number;
  average_completion_time: number | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  days_until_deletion?: number;
  published_data: PublishedData | null;
  first_published_at: string | null;
  product?: {
    id: string;
    name: string;
    logo_url: string | null;
  };
  content?: StudyContent[];
  completion_rate?: number;
}

// Search result types
export interface SearchResult {
  id: string;
  type: "study" | "participant" | "product";
  name: string;
  description?: string | null;
  status?: string;
  meta?: Record<string, unknown>;
}

// Study invitation for my-studies page
export interface StudyInvitation {
  id: string;
  study_id: string;
  study_name: string;
  study_goal?: string | null;
  study_cover_type: "generated" | "media";
  study_cover_url?: string | null;
  study_background_seed?: string | null;
  product_name?: string | null;
  product_logo_url?: string | null;
  status: "invited" | "viewed" | "started" | "completed" | "ignored";
  study_status?: "draft" | "active" | "ended" | "completed" | "archived" | null;
  reward_type?: string | null;
  reward_amount?: number | null;
  reward_status?: "pending" | "sent" | "claimed" | "none" | null;
  invited_at: string;
  viewed_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
}

export interface StudyContent {
  id: string;
  study_id: string;
  content_type: "image" | "video" | "prototype" | "question" | "ab_variant_a" | "ab_variant_b";
  title: string | null;
  description: string | null;
  media_url: string | null;
  prototype_url: string | null;
  question_type: "text" | "rating" | "multiple_choice" | "single_choice" | "scale" | "boolean" | null;
  question_options: Record<string, unknown> | null;
  is_required: boolean;
  order_index: number;
}

export interface TaskFlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    label: string;
    type: string;
    description?: string;
    instructions?: string;
    mediaItems?: Array<{
      id: string;
      type: "image" | "video";
      url: string;
      thumbnail?: string;
    }>;
    prototypeUrl?: string;
    questions?: Array<{
      id: string;
      text: string;
      type: "text" | "rating" | "choice" | "datetime";
      options?: string[];
      isOptional?: boolean;
    }>;
  };
  draggable?: boolean;
}

export interface TaskFlowEdge {
  id: string;
  source: string;
  target: string;
  animated?: boolean;
}

export interface TaskFlowData {
  nodes: TaskFlowNode[];
  edges: TaskFlowEdge[];
  created_at?: string;
  updated_at?: string;
}

// Participant types
export interface Participant {
  id: string;
  user_id: string | null;
  follower_id: string | null;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  location: string | null;
  status: "pending_invitation" | "linked" | "unlinked" | "opted_out";
  total_tests_completed: number;
  rating: number | null;
  group_id: string | null;
  custom_fields: Record<string, unknown>;
  reward_enabled: boolean;
  invite_token?: string | null;
  invite_sent_at?: string | null;
  invite_accepted_at?: string | null;
  created_at: string;
  updated_at: string;
  group?: ParticipantGroup | null;
  groups?: ParticipantGroup[]; // Multiple groups from memberships
  total_earnings?: number;
}

// Linked researcher type
export interface LinkedResearcher {
  participant_id: string;
  researcher_id: string;
  email: string;
  name?: string;
  status: string;
  linked_at: string;
  study_count?: number;
}

// Custom column types
export interface ParticipantCustomColumn {
  id: string;
  name: string;
  key: string;
  column_type: "text" | "number" | "select" | "date" | "boolean";
  options: { value: string; label: string }[];
  is_required: boolean;
  is_visible: boolean;
  order_index: number;
  created_at: string;
  updated_at: string;
}

export interface ParticipantGroup {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
  participant_count?: number;
}

// Product Role types
export interface ProductRole {
  id: string;
  product_id: string;
  name: string;
  description: string | null;
  color: string;
  created_at: string;
  updated_at: string;
}

// Product Location types
export interface ProductLocation {
  id: string;
  product_id: string;
  name: string;
  country: string | null;
  city: string | null;
  timezone: string | null;
  created_at: string;
  updated_at: string;
}

// Product Participant types
export interface ProductParticipant {
  id: string;
  product_id: string;
  participant_id: string;
  role_id: string | null;
  location_id: string | null;
  status: "pending" | "active" | "inactive" | "removed";
  invited_at: string | null;
  joined_at: string | null;
  invite_token: string | null;
  created_at: string;
  updated_at: string;
  participant?: {
    id: string;
    email: string;
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    status: string;
    total_tests_completed: number;
    rating: number | null;
  };
  role?: ProductRole;
  location?: ProductLocation;
}

// Analytics types
export interface StudyAnalytics {
  study_id: string;
  total_responses: number;
  completed_responses: number;
  in_progress_responses: number;
  abandoned_responses: number;
  completion_rate: number;
  target_completion_rate: number;
  average_completion_time: number;
  daily_responses: Record<string, number>;
}

// Study Response types
export interface InterviewAvailability {
  date: string;
  time: string;
}

export interface StudyResponse {
  id: string;
  study_id: string;
  participant_id: string | null;
  participant_name: string | null;
  participant_email: string | null;
  status: "in_progress" | "completed" | "abandoned";
  answers: Record<string, Record<string, { value: string | number | string[]; type: string }>>;
  started_at: string | null;
  completed_at: string | null;
  time_spent: number | null;
  device_info: Record<string, unknown> | null;
  interview_interested: boolean | null;
  interview_availability: InterviewAvailability[] | null;
  session_recording: unknown[] | null;
  session_recording_url: string | null;
  screen_recording_url: string | null;
  screen_recording_rejected: boolean | null;
  created_at: string;
  // Reward tracking fields
  reward_status: "none" | "locked" | "unlocked" | "redeemed" | "processing" | "completed";
  reward_amount: number | null;
  reward_currency: string;
  approved_at: string | null;
  approved_by: string | null;
  participant?: {
    id: string;
    email: string;
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
  } | null;
}

// Generic API response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private getAccessToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("access_token");
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    isRetry = false
  ): Promise<T> {
    const accessToken = this.getAccessToken();

    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (accessToken) {
      (headers as Record<string, string>)["Authorization"] =
        `Bearer ${accessToken}`;
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    // If unauthorized and we haven't retried yet, try to refresh the token
    if (response.status === 401 && !isRetry && !endpoint.includes("/auth/")) {
      const refreshToken = typeof window !== "undefined" 
        ? localStorage.getItem("refresh_token") 
        : null;
      
      if (refreshToken) {
        try {
          const refreshResponse = await fetch(`${this.baseUrl}/api/auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: refreshToken }),
          });
          
          const refreshData = await refreshResponse.json();
          
          if (refreshData.success && refreshData.data?.session) {
            this.saveSession(refreshData.data.session);
            // Retry the original request with new token
            return this.request<T>(endpoint, options, true);
          }
        } catch {
          // Refresh failed, clear session
          this.clearSession();
        }
      }
    }

    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  }

  // Auth endpoints
  async signUp(
    email: string,
    password: string,
    name?: string
  ): Promise<AuthResponse> {
    return this.request<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    });
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const response = await this.request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (response.success && response.data?.session) {
      this.saveSession(response.data.session);
    }

    return response;
  }

  async forgotPassword(email: string): Promise<AuthResponse> {
    return this.request<AuthResponse>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ password }),
    });
  }

  async verifyOtp(
    email: string,
    token: string,
    type: "email" | "recovery" | "signup"
  ): Promise<AuthResponse> {
    const response = await this.request<AuthResponse>("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, token, type }),
    });

    if (response.success && response.data?.session) {
      this.saveSession(response.data.session);
    }

    return response;
  }

  async refreshToken(): Promise<AuthResponse> {
    const refreshToken = localStorage.getItem("refresh_token");
    if (!refreshToken) {
      throw new Error("No refresh token available");
    }

    const response = await this.request<AuthResponse>("/api/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (response.success && response.data?.session) {
      this.saveSession(response.data.session);
    }

    return response;
  }

  async logout(): Promise<AuthResponse> {
    const response = await this.request<AuthResponse>("/api/auth/logout", {
      method: "POST",
    });

    this.clearSession();

    return response;
  }

  async getCurrentUser(): Promise<AuthResponse> {
    return this.request<AuthResponse>("/api/auth/me");
  }

  async updateProfile(data: {
    name?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    location?: string;
    company?: string;
    job_title?: string;
    bio?: string;
    avatar_url?: string;
    participation_enabled?: boolean;
    auto_share_info?: boolean;
  }): Promise<AuthResponse> {
    return this.request<AuthResponse>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<AuthResponse> {
    return this.request<AuthResponse>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
  }

  async uploadAvatar(
    file: File | Blob
  ): Promise<ApiResponse<{ url: string; fileName: string; fileType: string; fileSize: number }>> {
    const accessToken = this.getAccessToken();
    const formData = new FormData();

    // If it's a Blob (from canvas crop), give it a proper filename
    if (file instanceof Blob && !(file instanceof File)) {
      const extension = file.type.split("/")[1] || "png";
      formData.append("file", file, `avatar.${extension}`);
    } else {
      formData.append("file", file);
    }

    const response = await fetch(`${this.baseUrl}/api/uploads/avatar`, {
      method: "POST",
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Upload failed");
    }
    return data;
  }

  async uploadEmailLogo(
    file: File | Blob
  ): Promise<ApiResponse<{ url: string; fileName: string; fileType: string; fileSize: number }>> {
    const accessToken = this.getAccessToken();
    const formData = new FormData();

    // If it's a Blob (from canvas crop), give it a proper filename
    if (file instanceof Blob && !(file instanceof File)) {
      const extension = file.type.split("/")[1] || "png";
      formData.append("file", file, `email-logo.${extension}`);
    } else {
      formData.append("file", file);
    }

    const response = await fetch(`${this.baseUrl}/api/uploads/email-logo`, {
      method: "POST",
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Upload failed");
    }
    return data;
  }

  async uploadScreenRecording(
    file: Blob,
    studyId: string
  ): Promise<ApiResponse<{ url: string; fileName: string; fileType: string; fileSize: number }>> {
    const formData = new FormData();
    formData.append("file", file, `recording-${Date.now()}.webm`);
    formData.append("studyId", studyId);

    const response = await fetch(`${this.baseUrl}/api/uploads/screen-recording`, {
      method: "POST",
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Upload failed");
    }
    return data;
  }

  async uploadSessionRecording(
    events: unknown[],
    studyId: string
  ): Promise<ApiResponse<{ url: string; fileName: string; eventsCount: number }>> {
    const response = await fetch(`${this.baseUrl}/api/uploads/session-recording`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ studyId, events }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Upload failed");
    }
    return data;
  }

  async saveBankDetails(data: {
    account_holder_name: string;
    bank_name: string;
    account_number: string;
    routing_number: string;
  }): Promise<AuthResponse> {
    return this.request<AuthResponse>("/api/auth/bank-details", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async getBankDetails(): Promise<ApiResponse<BankDetails | null>> {
    return this.request<ApiResponse<BankDetails | null>>("/api/auth/bank-details");
  }

  // Session management
  private saveSession(session: Session): void {
    if (typeof window === "undefined") return;
    localStorage.setItem("access_token", session.access_token);
    localStorage.setItem("refresh_token", session.refresh_token);
    localStorage.setItem("expires_at", session.expires_at.toString());
  }

  clearSession(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("expires_at");
  }

  isAuthenticated(): boolean {
    if (typeof window === "undefined") return false;
    const accessToken = localStorage.getItem("access_token");
    const expiresAt = localStorage.getItem("expires_at");

    if (!accessToken || !expiresAt) return false;

    const now = Math.floor(Date.now() / 1000);
    return now < parseInt(expiresAt, 10);
  }

  // Payment endpoints
  async createCheckout(
    amount: number,
    options?: {
      currency?: string;
      productName?: string;
      customerEmail?: string;
    }
  ): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("/api/payments/create-checkout", {
      method: "POST",
      body: JSON.stringify({
        amount,
        ...options,
      }),
    });
  }

  async getCheckoutSession(sessionId: string): Promise<{
    success: boolean;
    message: string;
    data?: {
      id: string;
      status: string;
      paymentStatus: string;
      amountTotal: number;
      currency: string;
      customerEmail: string | null;
    };
  }> {
    return this.request(`/api/payments/session/${sessionId}`);
  }

  // Payment methods endpoints
  async createSetupIntent(options?: {
    customerEmail?: string;
  }): Promise<{
    success: boolean;
    message: string;
    data?: { url: string };
  }> {
    return this.request("/api/payments/setup-intent", {
      method: "POST",
      body: JSON.stringify(options || {}),
    });
  }

  async getPaymentMethods(): Promise<{
    success: boolean;
    message: string;
    data?: {
      paymentMethods: Array<{
        id: string;
        brand: string;
        last4: string;
        expMonth: number;
        expYear: number;
        isDefault: boolean;
      }>;
    };
  }> {
    return this.request("/api/payments/methods");
  }

  async setDefaultPaymentMethod(paymentMethodId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    return this.request(`/api/payments/methods/${paymentMethodId}/default`, {
      method: "PUT",
    });
  }

  async deletePaymentMethod(paymentMethodId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    return this.request(`/api/payments/methods/${paymentMethodId}`, {
      method: "DELETE",
    });
  }

  async getPaymentHistory(): Promise<{
    success: boolean;
    message: string;
    data?: {
      payments: Array<{
        id: string;
        date: string;
        description: string;
        amount: number;
        currency: string;
        status: "succeeded" | "pending" | "failed" | "refunded";
        receiptUrl: string | null;
        invoicePdf: string | null;
      }>;
    };
  }> {
    return this.request("/api/payments/history");
  }

  // OAuth endpoints
  async getGoogleOAuthUrl(platform?: "desktop"): Promise<{ success: boolean; data?: { url: string }; message?: string }> {
    const queryParams = platform ? `?platform=${platform}` : "";
    return this.request(`/api/auth/google${queryParams}`);
  }

  // Email endpoints
  async sendEmail(
    to: string,
    options?: {
      subject?: string;
      message?: string;
    }
  ): Promise<EmailResponse> {
    return this.request<EmailResponse>("/api/emails/send", {
      method: "POST",
      body: JSON.stringify({
        to,
        ...options,
      }),
    });
  }

  // ============ PRODUCTS ============

  async getProducts(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<ApiResponse<PaginatedResponse<Product>>> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.status) queryParams.set("status", params.status);
    if (params?.search) queryParams.set("search", params.search);
    
    const query = queryParams.toString();
    return this.request(`/api/products${query ? `?${query}` : ""}`);
  }

  async getProduct(id: string): Promise<ApiResponse<Product>> {
    return this.request(`/api/products/${id}`);
  }

  async createProduct(data: {
    name: string;
    description?: string;
    url?: string;
    logo_url?: string;
  }): Promise<ApiResponse<Product>> {
    return this.request("/api/products", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateProduct(
    id: string,
    data: Partial<Product>
  ): Promise<ApiResponse<Product>> {
    return this.request(`/api/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteProduct(id: string): Promise<ApiResponse> {
    return this.request(`/api/products/${id}`, {
      method: "DELETE",
    });
  }

  // ============ PRODUCT ROLES ============

  async getProductRoles(productId: string): Promise<ApiResponse<ProductRole[]>> {
    return this.request(`/api/products/${productId}/roles`);
  }

  async createProductRole(
    productId: string,
    data: { name: string; description?: string; color?: string }
  ): Promise<ApiResponse<ProductRole>> {
    return this.request(`/api/products/${productId}/roles`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateProductRole(
    productId: string,
    roleId: string,
    data: Partial<ProductRole>
  ): Promise<ApiResponse<ProductRole>> {
    return this.request(`/api/products/${productId}/roles/${roleId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteProductRole(productId: string, roleId: string): Promise<ApiResponse> {
    return this.request(`/api/products/${productId}/roles/${roleId}`, {
      method: "DELETE",
    });
  }

  // ============ PRODUCT LOCATIONS ============

  async getProductLocations(productId: string): Promise<ApiResponse<ProductLocation[]>> {
    return this.request(`/api/products/${productId}/locations`);
  }

  async createProductLocation(
    productId: string,
    data: { name: string; country?: string; city?: string; timezone?: string }
  ): Promise<ApiResponse<ProductLocation>> {
    return this.request(`/api/products/${productId}/locations`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateProductLocation(
    productId: string,
    locationId: string,
    data: Partial<ProductLocation>
  ): Promise<ApiResponse<ProductLocation>> {
    return this.request(`/api/products/${productId}/locations/${locationId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteProductLocation(productId: string, locationId: string): Promise<ApiResponse> {
    return this.request(`/api/products/${productId}/locations/${locationId}`, {
      method: "DELETE",
    });
  }

  // ============ PRODUCT PARTICIPANTS ============

  async getProductParticipants(
    productId: string,
    params?: {
      page?: number;
      limit?: number;
      status?: string;
      role_id?: string;
      location_id?: string;
      search?: string;
    }
  ): Promise<ApiResponse<PaginatedResponse<ProductParticipant>>> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.status) queryParams.set("status", params.status);
    if (params?.role_id) queryParams.set("role_id", params.role_id);
    if (params?.location_id) queryParams.set("location_id", params.location_id);
    if (params?.search) queryParams.set("search", params.search);
    
    const query = queryParams.toString();
    return this.request(`/api/products/${productId}/participants${query ? `?${query}` : ""}`);
  }

  async addProductParticipant(
    productId: string,
    data: { participant_id: string; role_id?: string; location_id?: string }
  ): Promise<ApiResponse<ProductParticipant>> {
    return this.request(`/api/products/${productId}/participants`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async inviteProductParticipant(
    productId: string,
    data: { email: string; role_id?: string; location_id?: string }
  ): Promise<ApiResponse<{ invite_token: string; email: string }>> {
    return this.request(`/api/products/${productId}/participants/invite`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateProductParticipant(
    productId: string,
    participantId: string,
    data: { role_id?: string | null; location_id?: string | null; status?: string }
  ): Promise<ApiResponse<ProductParticipant>> {
    return this.request(`/api/products/${productId}/participants/${participantId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async removeProductParticipant(productId: string, participantId: string): Promise<ApiResponse> {
    return this.request(`/api/products/${productId}/participants/${participantId}`, {
      method: "DELETE",
    });
  }

  async bulkAddProductParticipants(
    productId: string,
    data: { participant_ids: string[]; role_id?: string; location_id?: string }
  ): Promise<ApiResponse<{ added: number; skipped: number }>> {
    return this.request(`/api/products/${productId}/participants/bulk`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // ============ STUDIES ============

  async getStudies(params?: {
    page?: number;
    limit?: number;
    status?: string;
    product_id?: string;
    search?: string;
  }): Promise<ApiResponse<PaginatedResponse<Study>>> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.status) queryParams.set("status", params.status);
    if (params?.product_id) queryParams.set("product_id", params.product_id);
    if (params?.search) queryParams.set("search", params.search);
    
    const query = queryParams.toString();
    return this.request(`/api/studies${query ? `?${query}` : ""}`);
  }

  async getStudy(id: string): Promise<ApiResponse<Study>> {
    return this.request(`/api/studies/${id}`);
  }

  async createStudy(data: {
    product_id: string;
    name: string;
    goal?: string;
    instructions?: string;
    study_type?: Study["study_type"];
    target_responses?: number;
    end_date?: string;
    reward_type?: Study["reward_type"];
    reward_amount?: number;
    participant_group_id?: string;
  }): Promise<ApiResponse<Study>> {
    return this.request("/api/studies", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateStudy(
    id: string,
    data: Partial<Study>
  ): Promise<ApiResponse<Study>> {
    return this.request(`/api/studies/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteStudy(id: string, permanent = false): Promise<ApiResponse> {
    return this.request(`/api/studies/${id}${permanent ? "?permanent=true" : ""}`, {
      method: "DELETE",
    });
  }

  async getTrashedStudies(params?: {
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<PaginatedResponse<Study>>> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    
    const query = queryParams.toString();
    return this.request(`/api/studies/trash/list${query ? `?${query}` : ""}`);
  }

  async restoreStudy(id: string): Promise<ApiResponse<Study>> {
    return this.request(`/api/studies/${id}/restore`, {
      method: "POST",
    });
  }

  async emptyTrash(): Promise<ApiResponse> {
    return this.request("/api/studies/trash/empty", {
      method: "DELETE",
    });
  }

  async getTaskFlow(studyId: string): Promise<ApiResponse<TaskFlowData>> {
    return this.request(`/api/studies/${studyId}/task-flow`);
  }

  async saveTaskFlow(
    studyId: string,
    data: TaskFlowData
  ): Promise<ApiResponse<TaskFlowData>> {
    return this.request(`/api/studies/${studyId}/task-flow`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async addStudyContent(
    studyId: string,
    data: Partial<StudyContent>
  ): Promise<ApiResponse<StudyContent>> {
    return this.request(`/api/studies/${studyId}/content`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Invite participants to a study
  async inviteParticipantsToStudy(
    studyId: string,
    data: {
      participant_ids?: string[];
      group_ids?: string[];
      emails?: string[];
    }
  ): Promise<ApiResponse<{ invited: number; failed: number; results: Array<{ email: string; success: boolean; error?: string }> }>> {
    return this.request(`/api/studies/${studyId}/invite`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Get study invitations
  async getStudyInvitations(studyId: string): Promise<ApiResponse<StudyInvitation[]>> {
    return this.request(`/api/studies/${studyId}/invitations`);
  }

  async updateStudyContent(
    studyId: string,
    contentId: string,
    data: Partial<StudyContent>
  ): Promise<ApiResponse<StudyContent>> {
    return this.request(`/api/studies/${studyId}/content/${contentId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteStudyContent(
    studyId: string,
    contentId: string
  ): Promise<ApiResponse> {
    return this.request(`/api/studies/${studyId}/content/${contentId}`, {
      method: "DELETE",
    });
  }

  async getStudyAnalytics(id: string): Promise<ApiResponse<StudyAnalytics>> {
    return this.request(`/api/studies/${id}/analytics`);
  }

  // ============ STUDY RESPONSES ============

  async getStudyResponses(
    studyId: string,
    params?: {
      page?: number;
      limit?: number;
      status?: string;
      search?: string;
      is_preview?: boolean;
    }
  ): Promise<ApiResponse<PaginatedResponse<StudyResponse>>> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.status) queryParams.set("status", params.status);
    if (params?.search) queryParams.set("search", params.search);
    if (params?.is_preview !== undefined) queryParams.set("is_preview", params.is_preview.toString());

    const query = queryParams.toString();
    return this.request(`/api/studies/${studyId}/responses${query ? `?${query}` : ""}`);
  }

  async getStudyResponse(
    studyId: string,
    responseId: string
  ): Promise<ApiResponse<StudyResponse>> {
    return this.request(`/api/studies/${studyId}/responses/${responseId}`);
  }

  async submitStudyResponse(
    studyId: string,
    data: {
      participant_id?: string;
      participant_name?: string;
      participant_email?: string;
      answers: Record<string, Record<string, { value: string | number | string[]; type: string }>>;
      time_spent?: number;
      device_info?: Record<string, unknown>;
      status?: "in_progress" | "completed" | "abandoned";
      interview_interested?: boolean | null;
      interview_availability?: InterviewAvailability[];
      session_recording_url?: string;
      screen_recording_url?: string;
      screen_recording_rejected?: boolean;
      is_preview?: boolean;
    }
  ): Promise<ApiResponse<StudyResponse>> {
    return this.request(`/api/studies/${studyId}/responses`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateStudyResponse(
    studyId: string,
    responseId: string,
    data: { status: string }
  ): Promise<ApiResponse<StudyResponse>> {
    return this.request(`/api/studies/${studyId}/responses/${responseId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async deleteStudyResponse(
    studyId: string,
    responseId: string
  ): Promise<ApiResponse> {
    return this.request(`/api/studies/${studyId}/responses/${responseId}`, {
      method: "DELETE",
    });
  }

  // ============ PARTICIPANTS ============

  async getParticipants(params?: {
    page?: number;
    limit?: number;
    status?: string;
    group_id?: string;
    product_id?: string;
    not_in_product?: string;
    search?: string;
  }): Promise<ApiResponse<PaginatedResponse<Participant & { linked_products_count?: number }>>> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.status) queryParams.set("status", params.status);
    if (params?.group_id) queryParams.set("group_id", params.group_id);
    if (params?.product_id) queryParams.set("product_id", params.product_id);
    if (params?.not_in_product) queryParams.set("not_in_product", params.not_in_product);
    if (params?.search) queryParams.set("search", params.search);
    
    const query = queryParams.toString();
    return this.request(`/api/participants${query ? `?${query}` : ""}`);
  }

  async getParticipant(id: string): Promise<ApiResponse<Participant>> {
    return this.request(`/api/participants/${id}`);
  }

  async getMyParticipant(): Promise<ApiResponse<Participant | null>> {
    return this.request(`/api/participants/me`);
  }

  async createParticipant(data: {
    email: string;
    full_name?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    location?: string;
    group_id?: string;
    custom_fields?: Record<string, unknown>;
  }): Promise<ApiResponse<Participant>> {
    return this.request("/api/participants", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateParticipant(
    id: string,
    data: Partial<Participant>
  ): Promise<ApiResponse<Participant>> {
    return this.request(`/api/participants/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteParticipant(id: string): Promise<ApiResponse> {
    return this.request(`/api/participants/${id}`, {
      method: "DELETE",
    });
  }

  async checkParticipantEmail(email: string): Promise<ApiResponse<{
    exists: boolean;
    status?: "pending_invitation" | "linked" | "unlinked" | "opted_out";
    in_casandra?: boolean;
    participant_id?: string;
  }>> {
    return this.request(`/api/participants/check-email?email=${encodeURIComponent(email)}`);
  }

  async getParticipantHistory(id: string): Promise<ApiResponse<unknown[]>> {
    return this.request(`/api/participants/${id}/history`);
  }

  // Participant Groups
  async getParticipantGroupsList(): Promise<ApiResponse<ParticipantGroup[]>> {
    return this.request("/api/participants/groups/all");
  }

  async createParticipantGroup(data: {
    name: string;
    description?: string;
    color?: string;
  }): Promise<ApiResponse<ParticipantGroup>> {
    return this.request("/api/participants/groups", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateParticipantGroup(
    id: string,
    data: Partial<ParticipantGroup>
  ): Promise<ApiResponse<ParticipantGroup>> {
    return this.request(`/api/participants/groups/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteParticipantGroup(id: string): Promise<ApiResponse> {
    return this.request(`/api/participants/groups/${id}`, {
      method: "DELETE",
    });
  }

  // Bulk group operations
  async bulkAddToGroup(participantIds: string[], groupId: string): Promise<ApiResponse> {
    return this.request("/api/participants/bulk/add-to-group", {
      method: "POST",
      body: JSON.stringify({ participant_ids: participantIds, group_id: groupId }),
    });
  }

  async bulkRemoveFromGroup(participantIds: string[], groupId: string): Promise<ApiResponse> {
    return this.request("/api/participants/bulk/remove-from-group", {
      method: "POST",
      body: JSON.stringify({ participant_ids: participantIds, group_id: groupId }),
    });
  }

  async getParticipantGroups(participantId: string): Promise<ApiResponse<ParticipantGroup[]>> {
    return this.request(`/api/participants/${participantId}/groups`);
  }

  async bulkGetParticipantGroups(participantIds: string[]): Promise<ApiResponse<Record<string, ParticipantGroup[]>>> {
    return this.request("/api/participants/bulk/get-groups", {
      method: "POST",
      body: JSON.stringify({ participant_ids: participantIds }),
    });
  }

  // ============ INVITATIONS ============

  // Resend invitation to a participant
  async resendInvitation(participantId: string): Promise<ApiResponse> {
    return this.request(`/api/participants/${participantId}/resend-invite`, {
      method: "POST",
    });
  }

  // Bulk invite participants
  async bulkInviteParticipants(participants: Array<{
    email: string;
    full_name?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    location?: string;
    group_id?: string;
    custom_fields?: Record<string, unknown>;
  }>): Promise<ApiResponse<{
    results: Array<{
      email: string;
      success: boolean;
      error?: string;
      id?: string;
    }>;
    summary: {
      total: number;
      success: number;
      failed: number;
    };
  }>> {
    return this.request("/api/participants/bulk/invite", {
      method: "POST",
      body: JSON.stringify({ participants }),
    });
  }

  // Link user to pending invitations by email (called after login/signup)
  async linkByEmail(userId: string, email: string): Promise<ApiResponse<{ linked_count: number }>> {
    return this.request("/api/invitation/link-by-email", {
      method: "POST",
      body: JSON.stringify({ user_id: userId, email }),
    });
  }

  // Validate an invitation token (no auth required)
  async validateInvitation(token: string): Promise<ApiResponse<{
    id: string;
    email: string;
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    invite_sent_at: string | null;
    status: string;
  }>> {
    return this.request(`/api/invitation/validate/${token}`);
  }

  // Validate a study invitation token (no auth required)
  async validateStudyInvitation(token: string): Promise<ApiResponse<{
    id: string;
    study_id: string;
    email: string;
    status: string;
    study?: {
      id: string;
      name: string;
      goal: string | null;
      reward_type: string | null;
      reward_amount: number | null;
      status: string;
      product?: {
        id: string;
        name: string;
        logo_url: string | null;
      };
    };
  }>> {
    return this.request(`/api/invitation/study/validate/${token}`);
  }

  // Signup with invitation token (no auth required)
  async signUpWithInvite(data: {
    email: string;
    password: string;
    name?: string;
    invite_token: string;
  }): Promise<AuthResponse> {
    return this.request("/api/auth/signup-with-invite", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Get invited studies for authenticated participant
  async getMyInvitedStudies(): Promise<ApiResponse<StudyInvitation[]>> {
    return this.request("/api/invitation/my-studies/invited");
  }

  // Get participated studies for authenticated participant
  async getMyParticipatedStudies(status?: string): Promise<ApiResponse<StudyInvitation[]>> {
    const url = status
      ? `/api/invitation/my-studies/participated?status=${status}`
      : "/api/invitation/my-studies/participated";
    return this.request(url);
  }

  // Mark study invitation as viewed
  async markStudyViewed(invitationId: string): Promise<ApiResponse> {
    return this.request(`/api/invitation/study/${invitationId}/view`, {
      method: "POST",
    });
  }

  // Mark all pending invitations as viewed
  async markAllInvitationsViewed(): Promise<ApiResponse<{ updated_count: number }>> {
    return this.request("/api/invitation/mark-all-viewed", {
      method: "POST",
    });
  }

  // Start a study
  async startStudy(invitationId: string): Promise<ApiResponse> {
    return this.request(`/api/invitation/study/${invitationId}/start`, {
      method: "POST",
    });
  }

  // Complete a study
  async completeStudy(invitationId: string): Promise<ApiResponse> {
    return this.request(`/api/invitation/study/${invitationId}/complete`, {
      method: "POST",
    });
  }

  // Get pending invitations count for badge
  async getPendingInvitationsCount(): Promise<ApiResponse<{ count: number }>> {
    return this.request("/api/invitation/pending-count");
  }

  // ============ CUSTOM COLUMNS ============

  async getParticipantCustomColumns(): Promise<ApiResponse<ParticipantCustomColumn[]>> {
    return this.request("/api/participant-columns");
  }

  async createParticipantCustomColumn(data: {
    name: string;
    column_type?: ParticipantCustomColumn["column_type"];
    options?: { value: string; label: string }[];
    is_required?: boolean;
  }): Promise<ApiResponse<ParticipantCustomColumn>> {
    return this.request("/api/participant-columns", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateParticipantCustomColumn(
    id: string,
    data: Partial<ParticipantCustomColumn>
  ): Promise<ApiResponse<ParticipantCustomColumn>> {
    return this.request(`/api/participant-columns/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteParticipantCustomColumn(id: string): Promise<ApiResponse> {
    return this.request(`/api/participant-columns/${id}`, {
      method: "DELETE",
    });
  }

  async reorderParticipantCustomColumns(
    columns: { id: string; order_index: number }[]
  ): Promise<ApiResponse> {
    return this.request("/api/participant-columns/reorder", {
      method: "PUT",
      body: JSON.stringify({ columns }),
    });
  }

  async importParticipants(
    file: File
  ): Promise<ApiResponse<{ imported: number; skipped: number; errors: string[] }>> {
    const accessToken = this.getAccessToken();
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${this.baseUrl}/api/participant-columns/import`, {
      method: "POST",
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Import failed");
    }
    return data;
  }

  async downloadParticipantTemplate(): Promise<Blob> {
    const accessToken = this.getAccessToken();
    const response = await fetch(`${this.baseUrl}/api/participant-columns/template`, {
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });

    if (!response.ok) {
      throw new Error("Failed to download template");
    }

    return response.blob();
  }

  // ============ UPLOADS ============

  async uploadProductLogo(
    file: File | Blob,
    productId?: string
  ): Promise<ApiResponse<{ url: string; fileName: string; fileType: string; fileSize: number }>> {
    const accessToken = this.getAccessToken();
    const formData = new FormData();
    
    // If it's a Blob (from canvas crop), give it a proper filename
    if (file instanceof Blob && !(file instanceof File)) {
      const extension = file.type.split("/")[1] || "png";
      formData.append("file", file, `logo.${extension}`);
    } else {
      formData.append("file", file);
    }
    
    if (productId) {
      formData.append("productId", productId);
    }

    const response = await fetch(`${this.baseUrl}/api/uploads/product-logo`, {
      method: "POST",
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Upload failed");
    }
    return data;
  }

  async deleteProductLogo(fileName: string): Promise<ApiResponse> {
    return this.request(`/api/uploads/product-logo/${encodeURIComponent(fileName)}`, {
      method: "DELETE",
    });
  }

  // ============ USER SETTINGS ============

  async getUserSettings(): Promise<ApiResponse<UserSettings>> {
    return this.request("/api/user-settings");
  }

  async updateUserSettings(data: {
    email_logo_url?: string | null;
    email_subject_template?: string;
    email_body_template?: string;
    default_reward_currency?: string;
  }): Promise<ApiResponse<UserSettings>> {
    return this.request("/api/user-settings", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  // ============ REWARDS ============

  // Reward types
  async getMyRewards(params?: {
    page?: number;
    limit?: number;
    status?: "locked" | "unlocked" | "redeemed" | "processing" | "completed";
  }): Promise<ApiResponse<PaginatedResponse<{
    id: string;
    study_id: string;
    study_name: string;
    amount: number;
    currency: string;
    status: "locked" | "unlocked" | "redeemed" | "processing" | "completed";
    completed_at: string;
    approved_at: string | null;
    redeemed_at: string | null;
  }>>> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.status) queryParams.set("status", params.status);

    const query = queryParams.toString();
    return this.request(`/api/rewards${query ? `?${query}` : ""}`);
  }

  async getRewardBalance(): Promise<ApiResponse<{
    total_available: number;
    total_pending: number;
    total_redeemed: number;
    currency: string;
  }>> {
    return this.request("/api/rewards/balance");
  }

  async redeemReward(
    responseId: string,
    data: {
      method: "bank_transfer" | "gift_card";
      gift_card_product_id?: string;
    }
  ): Promise<ApiResponse<{
    id: string;
    status: string;
    method: string;
    gift_card_link?: string;
  }>> {
    return this.request(`/api/rewards/${responseId}/redeem`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async getGiftCards(currency?: string): Promise<ApiResponse<Array<{
    id: string;
    name: string;
    description: string;
    image_url: string;
    min_amount: number;
    max_amount: number;
    currency_codes: string[];
  }>>> {
    const queryParams = currency ? `?currency=${currency}` : "";
    return this.request(`/api/rewards/gift-cards${queryParams}`);
  }

  // Researcher: Approve rewards for study responses
  async approveRewards(
    studyId: string,
    responseIds: string[]
  ): Promise<ApiResponse<{ approved_count: number }>> {
    return this.request(`/api/studies/${studyId}/responses/approve`, {
      method: "POST",
      body: JSON.stringify({ response_ids: responseIds }),
    });
  }

  // ============ SEARCH ============

  async search(query: string, limit = 10): Promise<ApiResponse<SearchResult[]>> {
    const queryParams = new URLSearchParams();
    queryParams.set("q", query);
    queryParams.set("limit", limit.toString());

    return this.request(`/api/search?${queryParams.toString()}`);
  }
}

export const api = new ApiClient(API_BASE_URL);
