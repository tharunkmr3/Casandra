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
    };
    session?: {
      access_token: string;
      refresh_token: string;
      expires_at: number;
    };
  };
  error?: string;
}




