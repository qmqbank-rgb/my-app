
'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: ('student' | 'teacher' | 'admin')[];
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      try {
        // Login Session যাচাই
        const {
          data: sessionData,
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        const session = sessionData.session;

        if (!session) {
          router.replace('/login');
          return;
        }

        // সঠিক users টেবিল থেকে Role নেওয়া
        const {
          data: profile,
          error: profileError,
        } = await supabase
          .from('users')
          .select('id, email, role, full_name')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        const validRoles = ['student', 'teacher', 'admin'];

        if (!profile || !validRoles.includes(profile.role)) {
          router.replace('/unauthorized');
          return;
        }

        // অনুমোদিত Role যাচাই
        if (
          allowedRoles &&
          !allowedRoles.includes(
            profile.role as 'student' | 'teacher' | 'admin'
          )
        ) {
          router.replace('/unauthorized');
          return;
        }

        if (active) {
          setLoading(false);
        }
      } catch (error) {
        console.error('ProtectedRoute error:', error);

        if (active) {
          router.replace('/unauthorized');
        }
      }
    };

    void checkSession();

    return () => {
      active = false;
    };
  }, [router, allowedRoles]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">
        Loading...
      </div>
    );
  }

  return <>{children}</>;
}
