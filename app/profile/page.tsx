
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import ProfileForm from '@/components/ProfileForm';
import { useUser } from '@/context/UserContext';

interface UserProfile {
  id: string;
  email: string;
  role: string;
  full_name: string | null;
  avatar_url: string | null;
}

export default function ProfilePage() {
  const router = useRouter();

  // Navbar-এর UserContext
  const { refreshUser: refreshContextUser } = useUser();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile তথ্য লোড
  const fetchUser = useCallback(async () => {
    try {
      // Supabase Auth Session
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const sessionUser = session?.user;

      if (!sessionUser) {
        setUser(null);
        router.replace('/login?redirectedFrom=/profile');
        return;
      }

      // Database-এর users টেবিল থেকে তথ্য
      const { data: profile, error: profileError } = await supabase
        .from('users')
        .select('id, email, role, full_name')
        .eq('id', sessionUser.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        throw new Error(
          'আপনার users টেবিলে কোনো Profile পাওয়া যায়নি।'
        );
      }

      // Auth Metadata থেকে Avatar URL
      let avatarUrl =
        sessionUser.user_metadata?.avatar_url ??
        sessionUser.user_metadata?.picture ??
        null;

      // Metadata-তে URL না থাকলে পুরোনো ছবির URL
      if (!avatarUrl) {
        const { data } = supabase.storage
          .from('avatars')
          .getPublicUrl(`${sessionUser.id}.png`);

        avatarUrl = data.publicUrl;
      }

      // Profile State Update
      setUser({
        id: profile.id,
        email: profile.email ?? sessionUser.email ?? '',
        role: profile.role,
        full_name:
          profile.full_name ??
          sessionUser.user_metadata?.full_name ??
          null,
        avatar_url: avatarUrl,
      });

    } catch (error: unknown) {
      let errorMessage = 'Unknown error';

      if (error instanceof Error) {
        errorMessage = error.message;
      } else {
        try {
          errorMessage = JSON.stringify(error);
        } catch {
          errorMessage = String(error);
        }
      }

      console.error('PROFILE_ERROR_MESSAGE:', errorMessage);
      console.error('PROFILE_ERROR_STRING:', String(error));
      console.error('PROFILE_ERROR_OBJECT:', error);

      setUser(null);

    } finally {
      setLoading(false);
    }
  }, [router]);

  // Profile এবং Navbar উভয় Refresh
  const refreshAllUserData = useCallback(async () => {
    await refreshContextUser();
    await fetchUser();
  }, [refreshContextUser, fetchUser]);

  // প্রথমবার Profile লোড এবং Auth পরিবর্তন পর্যবেক্ষণ
  useEffect(() => {
    void fetchUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        router.replace('/login?redirectedFrom=/profile');
      } else if (
        event === 'SIGNED_IN' ||
        event === 'USER_UPDATED'
      ) {
        setTimeout(() => {
          void fetchUser();
        }, 0);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchUser, router]);

  // Loading
  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white">
        <p>প্রোফাইল লোড হচ্ছে...</p>
      </div>
    );
  }

  // Profile না পাওয়া গেলে
  if (!user) {
    return (
      <div className="min-h-screen grid place-items-center bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white">
        <div className="text-center">
          <p className="mb-4">
            প্রোফাইল লোড করা যায়নি।
          </p>

          <button
            onClick={() => {
              setLoading(true);
              void fetchUser();
            }}
            className="rounded-lg bg-blue-600 px-5 py-2 text-white hover:bg-blue-700"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 px-4 py-8 text-gray-900 dark:bg-gray-900 dark:text-white">
      <div className="mx-auto max-w-md rounded-xl bg-white p-6 shadow-sm dark:bg-gray-800">

        <h1 className="mb-6 text-center text-2xl font-bold">
          My Profile
        </h1>

        {/* Profile Picture */}
        <div className="mb-6 flex flex-col items-center">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt="Profile Avatar"
              width={100}
              height={100}
              className="h-24 w-24 rounded-full border object-cover"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-200 text-3xl font-semibold text-slate-600">
              {(user.full_name || 'U')
                .charAt(0)
                .toUpperCase()}
            </div>
          )}
        </div>

        {/* User Information */}
        <div className="space-y-3 break-words text-sm">
          <p>
            <strong>ID:</strong> {user.id}
          </p>

          <p>
            <strong>Email:</strong> {user.email}
          </p>

          <p>
            <strong>Role:</strong>{' '}
            <span className="font-semibold text-green-600">
              {user.role}
            </span>
          </p>

          <p>
            <strong>Full Name:</strong>{' '}
            {user.full_name || 'নাই'}
          </p>
        </div>

        {/* Profile Form */}
        <div className="mt-6 border-t border-gray-200 pt-6 dark:border-gray-700">
          <ProfileForm
            user={user}
            refreshUser={refreshAllUserData}
          />
        </div>

      </div>
    </main>
  );
}
