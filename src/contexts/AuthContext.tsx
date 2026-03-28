import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { insforge } from '../lib/insforge';

interface User {
  id: string;
  email: string;
  profile?: { name?: string; avatar_url?: string };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, name?: string) => Promise<{ requireVerification: boolean; error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithOAuth: (provider: 'google' | 'github') => Promise<void>;
  signOut: () => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    insforge.auth.getCurrentUser()
      .then(({ data }) => {
        if (data?.user) {
          setUser({ id: data.user.id, email: data.user.email, profile: data.user.profile });
        }
      })
      .catch(() => {
        // No session — that's fine
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const signUp = async (email: string, password: string, name?: string) => {
    const { data, error } = await insforge.auth.signUp({ email, password, name });
    if (error) return { requireVerification: false, error: error.message };
    if (data?.requireEmailVerification) return { requireVerification: true, error: null };
    if (data?.user) {
      setUser({ id: data.user.id, email: data.user.email, profile: data.user.profile });
    }
    return { requireVerification: false, error: null };
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await insforge.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    if (data?.user) {
      setUser({ id: data.user.id, email: data.user.email, profile: data.user.profile });
    }
    return { error: null };
  };

  const signInWithOAuth = async (provider: 'google' | 'github') => {
    await insforge.auth.signInWithOAuth({
      provider,
      redirectTo: `${window.location.origin}/workspace`,
    });
  };

  const verifyEmail = async (email: string, otp: string) => {
    const { data, error } = await insforge.auth.verifyEmail({ email, otp });
    if (error) return { error: error.message };
    if (data?.user) {
      setUser({ id: data.user.id, email: data.user.email });
    }
    return { error: null };
  };

  const signOutFn = async () => {
    await insforge.auth.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signUp, signIn, signInWithOAuth, signOut: signOutFn, verifyEmail }}>
      {children}
    </AuthContext.Provider>
  );
}
