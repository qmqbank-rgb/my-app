
'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import ProtectedRoute from '@/components/ProtectedRoute';

interface User {
  id: string;
  email: string;
  name?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  role: string;
  created_at?: string;
}

function DashboardContent() {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const fetchDashboardData = async () => {
      try {
        setError('');

        // Login Session যাচাই
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        const sessionUser = session?.user;

        if (!sessionUser) {
          router.replace('/login?redirectedFrom=/dashboard');
          return;
        }

        // Role এবং Profile public.users টেবিল থেকে নেওয়া
        const {
          data: profile,
          error: profileError,
        } = await supabase
          .from('users')
          .select('id, email, role, full_name')
          .eq('id', sessionUser.id)
          .maybeSingle();

        if (profileError) throw profileError;

        if (!profile) {
          throw new Error('users টেবিলে আপনার Profile পাওয়া যায়নি।');
        }

        const validRoles = ['student', 'teacher', 'admin'];

        if (!validRoles.includes(profile.role)) {
          throw new Error('আপনার Role সঠিক নয়।');
        }

        const currentUser: User = {
          id: profile.id,
          email: profile.email ?? sessionUser.email ?? '',
          name:
            profile.full_name ??
            sessionUser.user_metadata?.full_name ??
            sessionUser.user_metadata?.name ??
            null,
          full_name: profile.full_name ?? null,
          avatar_url:
            sessionUser.user_metadata?.avatar_url ??
            sessionUser.user_metadata?.picture ??
            null,
          role: profile.role,
        };

        if (!active) return;

        setUser(currentUser);

        // Admin এবং Teacher-এর জন্য User List
        if (['admin', 'teacher'].includes(profile.role)) {
          const {
            data: allUsers,
            error: usersError,
          } = await supabase
            .from('users')
            .select('*')
            .order('created_at', { ascending: false });

          if (usersError) throw usersError;

          if (active) {
            setUsers((allUsers ?? []) as User[]);
          }
        } else {
          setUsers([]);
        }
      } catch (err) {
        console.error('Dashboard error:', err);

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Dashboard লোড করা যায়নি।'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void fetchDashboardData();

    // Login / Logout পরিবর্তন পর্যবেক্ষণ
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === 'SIGNED_IN' ||
        event === 'SIGNED_OUT' ||
        event === 'USER_UPDATED'
      ) {
        setTimeout(() => {
          if (active) {
            setLoading(true);
            void fetchDashboardData();
          }
        }, 0);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-gray-100 dark:bg-gray-900">
        <p className="text-sm text-gray-500">Dashboard লোড হচ্ছে...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen grid place-items-center bg-gray-100 p-6 dark:bg-gray-900">
        <div className="max-w-md rounded-xl bg-white p-6 text-center shadow dark:bg-gray-800">
          <h2 className="mb-3 text-lg font-bold text-red-600">
            সমস্যা হয়েছে
          </h2>
          <p className="text-sm text-gray-700 dark:text-gray-200">
            {error}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-blue-600 px-5 py-2 text-white hover:bg-blue-700"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      </div>
    );
  }

  if (!user) return null;

  // Student Dashboard
  if (user.role === 'student') {
    return (
      <main className="min-h-screen bg-gray-100 p-6 text-gray-900 dark:bg-gray-900 dark:text-gray-100">
        <div className="mx-auto max-w-5xl rounded-xl bg-white p-6 shadow-sm dark:bg-gray-800">
          <h1 className="mb-4 text-3xl font-bold">
            Welcome, {user.name ?? user.email}
          </h1>

          {user.avatar_url && (
            <div className="relative mb-4 h-24 w-24">
              <Image
                src={user.avatar_url}
                alt="Avatar"
                fill
                className="rounded-full border object-cover"
                sizes="96px"
              />
            </div>
          )}

          <p className="mb-2">User ID: {user.id}</p>
          <p className="mb-2">Email: {user.email}</p>
          <p>
            Role:{' '}
            <span className="font-semibold text-blue-600">
              {user.role}
            </span>
          </p>
        </div>
      </main>
    );
  }

  // Admin / Teacher Dashboard
  return (
    <main className="min-h-screen bg-gray-100 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 rounded-xl bg-white p-6 shadow-sm dark:bg-gray-800">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Welcome, {user.name ?? user.email}
          </h1>

          <div className="mt-3 space-y-2 text-sm text-gray-600 dark:text-gray-300">
            <p>User ID: {user.id}</p>
            <p>Email: {user.email}</p>
            <p>
              Role:{' '}
              <span className="font-semibold text-green-600">
                {user.role}
              </span>
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl bg-white shadow-sm dark:bg-gray-800">
          <div className="border-b border-gray-200 p-5 dark:border-gray-700">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {user.role === 'admin'
                ? 'Admin Dashboard - User Management'
                : 'Teacher Dashboard - User List'}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              মোট User: {users.length}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-gray-100 dark:bg-gray-700">
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Created At</th>
                </tr>
              </thead>

              <tbody>
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className="border-t border-gray-200 dark:border-gray-700"
                  >
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-200">
                      {u.email}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={
                          u.role === 'admin'
                            ? 'font-semibold text-green-600'
                            : 'text-gray-700 dark:text-gray-200'
                        }
                      >
                        {u.role}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-gray-700 dark:text-gray-200">
                      {u.created_at
                        ? new Date(u.created_at).toLocaleString()
                        : '-'}
                    </td>
                  </tr>
                ))}

                {users.length === 0 && (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-4 py-8 text-center text-gray-500"
                    >
                      কোনো User পাওয়া যায়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}
