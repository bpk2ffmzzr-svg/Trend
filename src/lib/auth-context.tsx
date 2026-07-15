import { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { ReactNode } from "react";
import { getCurrentUserFn, signInFn, signUpFn, signOutFn } from "./auth-server";
import type { UserPublic } from "./auth-server";

type AuthState = {
  user: UserPublic | null;
  loading: boolean;
  error: string | null;
};

type AuthContextValue = AuthState & {
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    error: null,
  });

  // Load user on mount
  useEffect(() => {
    getCurrentUserFn()
      .then((result) => {
        setState({ user: result.user, loading: false, error: null });
      })
      .catch(() => {
        setState({ user: null, loading: false, error: null });
      });
  }, []);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const result = await signInFn({ data: { email, password } });
      setState({ user: result.user, loading: false, error: null });
    } catch (err: any) {
      const message = err instanceof Error ? err.message : "Sign in failed";
      setState((prev) => ({ ...prev, loading: false, error: message }));
      throw err;
    }
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, name: string) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const result = await signUpFn({ data: { email, password, name } });
        setState({ user: result.user, loading: false, error: null });
      } catch (err: any) {
        const message = err instanceof Error ? err.message : "Sign up failed";
        setState((prev) => ({ ...prev, loading: false, error: message }));
        throw err;
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    try {
      await signOutFn();
    } catch {
      // Ignore errors on sign out
    }
    setState({ user: null, loading: false, error: null });
  }, []);

  return (
    <AuthContext.Provider
      value={{ ...state, signIn, signUp, signOut, clearError }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}