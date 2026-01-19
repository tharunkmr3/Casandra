"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { api, type User } from "./api";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      if (!api.isAuthenticated()) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      const response = await api.getCurrentUser();
      if (response.success && response.data?.user) {
        setUser(response.data.user);
        // Link any pending invitations to this user (in case they were invited while logged out)
        try {
          await api.linkByEmail(response.data.user.id, response.data.user.email);
        } catch {
          // Silently fail - linking is not critical
        }
      } else {
        setUser(null);
        api.clearSession();
      }
    } catch {
      setUser(null);
      api.clearSession();
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const response = await api.login(email, password);
    if (response.success && response.data?.user) {
      setUser(response.data.user);
      // Link any pending invitations to this user
      try {
        await api.linkByEmail(response.data.user.id, response.data.user.email);
      } catch {
        // Silently fail - linking is not critical for login
      }
    } else {
      throw new Error(response.message || "Login failed");
    }
  };

  const signUp = async (email: string, password: string, name?: string) => {
    const response = await api.signUp(email, password, name);
    if (!response.success) {
      throw new Error(response.message || "Sign up failed");
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        signUp,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}




