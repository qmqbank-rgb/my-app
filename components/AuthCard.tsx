
'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import Input from '@/components/Input';
import SubmitButton from '@/components/SubmitButton';
import Link from 'next/link';

interface AuthCardProps {
  mode: 'login' | 'register';
  onError?: (msg: string) => void;
}

type RegisterRole = 'student' | 'teacher';

export default function AuthCard({ mode, onError }: AuthCardProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [registerRole, setRegisterRole] =
    useState<RegisterRole>('student');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectTo =
    searchParams.get('redirectedFrom') || '/dashboard';

  useEffect(() => {
    setError(null);
    setSuccess(null);
  }, [mode]);

  const handleError = (msg: string) => {
    setError(msg);
    onError?.(msg);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const cleanEmail = email.trim().toLowerCase();

      if (mode === 'register') {
        if (!fullName.trim()) {
          throw new Error('আপনার পূর্ণ নাম লিখুন।');
        }

        if (password.length < 6) {
          throw new Error('Password কমপক্ষে ৬ অক্ষরের হতে হবে।');
        }

        const { data: signUpData, error: signUpError } =
          await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              data: {
                full_name: fullName.trim(),
                role: registerRole,
              },
            },
          });

        if (signUpError) {
          if (
            signUpError.message.toLowerCase().includes('already registered')
          ) {
            throw new Error(
              'এই Email দিয়ে ইতোমধ্যে Account রয়েছে। অন্য Email ব্যবহার করুন।'
            );
          }

          throw new Error(
            signUpError.message || 'Account তৈরি করা যায়নি।'
          );
        }

        if (!signUpData.user) {
          throw new Error(
            'Supabase থেকে Account নিশ্চিত করা যায়নি। আবার চেষ্টা করুন।'
          );
        }

        // Duplicate বা আগে থেকে নিবন্ধিত Email শনাক্ত।
        if (
          signUpData.user.identities &&
          signUpData.user.identities.length === 0
        ) {
          throw new Error(
            'এই Email দিয়ে ইতোমধ্যে Account রয়েছে। অন্য Email ব্যবহার করুন অথবা Login করুন।'
          );
        }

        console.log('Registration result:', {
          userId: signUpData.user.id,
          email: signUpData.user.email,
          identitiesCount: signUpData.user.identities?.length,
          sessionCreated: !!signUpData.session,
          selectedRole: registerRole,
        });

        setPassword('');

        setSuccess(
          registerRole === 'teacher'
            ? 'শিক্ষক নিবন্ধন সফল হয়েছে। Email নিশ্চিত করার পর Admin-এর অনুমোদনের অপেক্ষায় থাকুন।'
            : 'Student Account তৈরি হয়েছে। Email নিশ্চিত করে Login করুন।'
        );
      } else {
        const { error: signInError } =
          await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });

        if (signInError) {
          if (
            signInError.message.includes('Invalid login credentials')
          ) {
            throw new Error('Email অথবা Password সঠিক নয়।');
          }

          if (
            signInError.message.includes('Email not confirmed')
          ) {
            throw new Error(
              'প্রথমে আপনার Email-এর Confirmation Link-এ ক্লিক করুন।'
            );
          }

          throw new Error(
            signInError.message || 'Login করা যায়নি।'
          );
        }

        setSuccess('Login সফল হয়েছে!');
        router.push(redirectTo);
      }
    } catch (err: unknown) {
      handleError(
        err instanceof Error
          ? err.message
          : 'একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const { error: oauthError } =
        await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo:
              process.env.NEXT_PUBLIC_SUPABASE_REDIRECT_URI ||
              redirectTo,
          },
        });

      if (oauthError) {
        throw oauthError;
      }
    } catch (err: unknown) {
      handleError(
        err instanceof Error
          ? err.message
          : 'Google Sign-in ব্যর্থ হয়েছে।'
      );

      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-gray-50 to-gray-200 dark:from-gray-950 dark:to-black p-6">
      <div className="w-full max-w-md p-8 rounded-3xl bg-white/95 dark:bg-gray-800/95 shadow-2xl backdrop-blur-md">

        <h1 className="text-2xl font-bold mb-6 text-gray-900 dark:text-white text-center">
          {mode === 'register'
            ? 'Create an account'
            : 'Welcome back'}
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">

          {mode === 'register' && (
            <>
              <Input
                label="Full Name"
                type="text"
                placeholder="আপনার পূর্ণ নাম"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-300"
              />

              <div className="space-y-3">
                <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200">
                  আপনি কোন ধরনের Account তৈরি করতে চান?
                </label>

                <label className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-600 p-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
                  <input
                    type="radio"
                    name="registerRole"
                    value="student"
                    checked={registerRole === 'student'}
                    onChange={() => setRegisterRole('student')}
                    className="h-4 w-4 accent-green-600"
                  />

                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">
                      Student (শিক্ষার্থী)
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-300">
                      শিক্ষার্থী হিসেবে Account তৈরি করুন।
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-600 p-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
                  <input
                    type="radio"
                    name="registerRole"
                    value="teacher"
                    checked={registerRole === 'teacher'}
                    onChange={() => setRegisterRole('teacher')}
                    className="h-4 w-4 accent-green-600"
                  />

                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">
                      Teacher (শিক্ষক)
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-300">
                      শিক্ষক হিসেবে নিবন্ধন করুন।
                    </p>
                  </div>
                </label>

                {registerRole === 'teacher' && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3 text-sm text-amber-800 dark:text-amber-200">
                    Teacher Account তৈরি হওয়ার পর Admin-এর অনুমোদন প্রয়োজন হবে।
                  </div>
                )}
              </div>
            </>
          )}

          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-300"
          />

          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-300"
          />

          {mode === 'login' && (
            <div className="mt-2 text-right text-sm text-gray-700 dark:text-gray-300">
              <Link
                href="/forgot-password"
                className="font-semibold underline hover:text-gray-900 dark:hover:text-white"
              >
                Forgot password?
              </Link>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-800/50 dark:border-red-700 px-4 py-3 text-sm text-red-700 dark:text-red-200"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-800/50 dark:border-emerald-700 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-200"
            >
              {success}
            </div>
          )}

          <SubmitButton loading={loading}>
            {mode === 'register'
              ? 'Create account'
              : 'Sign in'}
          </SubmitButton>
        </form>

        <div className="mt-6 text-center text-sm text-gray-700 dark:text-gray-300">
          {mode === 'register' ? (
            <span>
              Already have an account?{' '}
              <Link href="/login" className="font-semibold underline">
                Sign in
              </Link>
            </span>
          ) : (
            <span>
              New here?{' '}
              <Link href="/register" className="font-semibold underline">
                Create an account
              </Link>
            </span>
          )}
        </div>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full rounded-2xl border border-gray-300 bg-white dark:bg-gray-700 px-4 py-3 font-semibold text-gray-900 dark:text-white shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 transition disabled:opacity-50"
          >
            Continue with Google
          </button>
        </div>

        <p className="mt-4 text-center text-xs text-gray-500 dark:text-gray-300">
          By continuing you agree to our Terms & Privacy.
        </p>

      </div>
    </div>
  );
}
