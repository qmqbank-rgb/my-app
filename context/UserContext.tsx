
'use client';

import {
  createContext,
  useContext,
  ReactNode,
  useState,
  useEffect,
  useCallback,
} from 'react';

import { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';

interface UserContextType {
  user: User | null;
  refreshUser: () => Promise<void>;
  loading: boolean;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // সর্বশেষ User তথ্য Refresh
  const refreshUser = useCallback(async () => {
    const { data, error } = await supabase.auth.getUser();

    if (!error) {
      setUser(data.user);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    // প্রথমবার Login Session যাচাই
    const loadInitialUser = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        setUser(null);
      } else {
        setUser(data.session?.user ?? null);
      }

      setLoading(false);
    };

    void loadInitialUser();

    // Login, Logout, Profile Update পর্যবেক্ষণ
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) return;

        setUser(session?.user ?? null);

        if (
          event === 'INITIAL_SESSION' ||
          event === 'SIGNED_IN' ||
          event === 'SIGNED_OUT' ||
          event === 'USER_UPDATED'
        ) {
          setLoading(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <UserContext.Provider
      value={{
        user,
        refreshUser,
        loading,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);

  if (!context) {
    throw new Error('useUser must be used within UserProvider');
  }

  return context;
};
