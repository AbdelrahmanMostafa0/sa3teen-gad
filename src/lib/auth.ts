import axios from "axios";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  fullName: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: {
    id: string;
    fullName: string;
    email: string;
    profilePicture?: string;
    provider: string;
  };
  token?: string;
  errors?: Record<string, string[]>;
}

// Login with email and password
export async function login(
  credentials: LoginCredentials,
): Promise<AuthResponse> {
  try {
    const response = await axios.post<AuthResponse>(
      "/api/auth/login",
      credentials,
    );

    return response.data;
  } catch (error: unknown) {
    return (
      (error as { response: { data: AuthResponse } })?.response?.data || {
        success: false,
        message: "حدث خطأ ما. يرجى المحاولة لاحقاً",
      }
    );
  }
}

// Register with email and password
export async function register(
  credentials: RegisterCredentials,
): Promise<AuthResponse> {
  try {
    const response = await axios.post<AuthResponse>(
      "/api/auth/register",
      credentials,
    );

    return response.data;
  } catch (error: unknown) {
    return (
      (error as { response: { data: AuthResponse } })?.response?.data || {
        success: false,
        message: "حدث خطأ ما. يرجى المحاولة لاحقاً",
      }
    );
  }
}

// Login with Google
export async function loginWithGoogle(
  access_token: string,
): Promise<AuthResponse> {
  try {
    const response = await axios.post<AuthResponse>("/api/auth/google", {
      access_token,
    });

    return response.data;
  } catch (error: unknown) {
    return (
      (error as { response: { data: AuthResponse } })?.response?.data || {
        success: false,
        message: "حدث خطأ ما. يرجى المحاولة لاحقاً",
      }
    );
  }
}

const post = async (url: string, body: object): Promise<AuthResponse> => {
  try {
    return (await axios.post<AuthResponse>(url, body)).data;
  } catch (error) {
    const answer = axios.isAxiosError(error) && error.response?.data;
    return answer?.message
      ? answer
      : { success: false, message: "حصلت مشكلة. جرّب تاني كمان شوية" };
  }
};

/** Asks for a password reset email. */
export const forgotPassword = (email: string) =>
  post("/api/auth/forgot-password", { email });

/** Saves a new password with the token from the email, and signs in. */
export const resetPassword = (token: string, password: string) =>
  post("/api/auth/reset-password", { token, password });
