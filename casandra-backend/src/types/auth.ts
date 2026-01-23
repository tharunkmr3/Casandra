export interface SignUpRequest {
  email: string;
  password: string;
  name?: string;
}

export interface SignInRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  password: string;
}

export interface VerifyOtpRequest {
  email: string;
  token: string;
  type: "email" | "recovery" | "signup";
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data?: {
    user?: {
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
    };
    session?: {
      access_token: string;
      refresh_token: string;
      expires_at: number;
    };
  };
  error?: string;
}




