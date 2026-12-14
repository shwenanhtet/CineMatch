import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

export type User = {
  id: number;
  username: string;
  email: string;
  role: 'user' | 'admin';
  banned?: number | boolean;
};

export type AuthValue = {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string, confirm: string) => Promise<void>;
};

const AuthContext = createContext<AuthValue>({
  user: null,
  isAdmin: false,
  loading: true,
  error: null,
  refresh: async () => {},
  signOut: async () => {},
  login: async () => {},
  register: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    try {
      const result = await api.getSession();
      if (result && result.success && result.data && result.data.user) {
        setUser(result.data.user as User);
      } else {
        setUser(null);
      }
    } catch (err: any) {
      setUser(null);
    }
  };

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const result = await api.getSession();
        if (!active) return;
        if (result && result.success && result.data && result.data.user) {
          setUser(result.data.user as User);
        } else {
          setUser(null);
        }
      } catch (err: any) {
        if (!active) return;
        setUser(null);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void init();

    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    setError(null);
    const result = await api.login(email, password);
    if (result && result.data && result.data.user) {
      setUser(result.data.user as User);
    }
    await refresh();
  };

  const register = async (username: string, email: string, password: string, confirm: string) => {
    setError(null);
    const result = await api.register(username, email, password, confirm);
    if (result && result.data && result.data.user) {
      setUser(result.data.user as User);
    }
    await refresh();
  };

  const signOut = async () => {
    setError(null);
    try {
      await api.logout();
    } catch (err: any) {
    }
    setUser(null);
  };

  const value: AuthValue = {
    user,
    isAdmin: user?.role === 'admin',
    loading,
    error,
    refresh,
    signOut,
    login,
    register,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
