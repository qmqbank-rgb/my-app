
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

interface UserProfile {
  id: string;
  email: string;
  role: string;
  full_name?: string | null;
  avatar_url?: string | null;
}

interface ProfileFormProps {
  user: UserProfile;
  refreshUser: () => Promise<void>;
}

export default function ProfileForm({
  user,
  refreshUser,
}: ProfileFormProps) {
  const [fullName, setFullName] = useState(user.full_name ?? '');
  const [email, setEmail] = useState(user.email ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatar_url ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setFullName(user.full_name ?? '');
    setEmail(user.email ?? '');
    setAvatarUrl(user.avatar_url ?? '');
  }, [user]);

  const handleAvatarChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    setError('');
    setMessage('');

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('শুধু JPG, PNG, WEBP অথবা GIF ছবি ব্যবহার করুন।');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('ছবির সাইজ সর্বোচ্চ ৫ MB হতে পারবে।');
      event.target.value = '';
      return;
    }

    setAvatarFile(file);
    setAvatarUrl(URL.createObjectURL(file));
  };

  const uploadAvatar = async (): Promise<string> => {
    if (!avatarFile) return user.avatar_url ?? '';

    const extension = avatarFile.name.split('.').pop()?.toLowerCase();

    const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

    if (!extension || !allowedExtensions.includes(extension)) {
      throw new Error('ছবির ফাইল ফরম্যাট সঠিক নয়।');
    }

    // INSERT Policy অনুযায়ী নিজের User ID-এর ফোল্ডারে Upload
    const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, avatarFile, {
        cacheControl: '3600',
        upsert: false,
        contentType: avatarFile.type,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    if (!data.publicUrl) {
      throw new Error('ছবির URL পাওয়া যায়নি।');
    }

    return data.publicUrl;
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.user || session.user.id !== user.id) {
        throw new Error('আপনার সেশন পাওয়া যায়নি। আবার লগইন করুন।');
      }

      const trimmedName = fullName.trim();
      const trimmedEmail = email.trim();

      if (!trimmedName) {
        throw new Error('আপনার পূর্ণ নাম লিখুন।');
      }

      if (!trimmedEmail) {
        throw new Error('আপনার ইমেইল লিখুন।');
      }

      // নতুন Avatar Upload
      let newAvatarUrl = user.avatar_url ?? '';

      if (avatarFile) {
        newAvatarUrl = await uploadAvatar();
      }

      // public.users টেবিলে Full Name Update
      const { error: userError } = await supabase
        .from('users')
        .update({
          full_name: trimmedName,
        })
        .eq('id', user.id);

      if (userError) throw userError;

      // Auth metadata-তে Avatar ও Full Name সংরক্ষণ
      const metadataUpdate: {
        data: {
          full_name: string;
          avatar_url: string;
        };
        email?: string;
      } = {
        data: {
          full_name: trimmedName,
          avatar_url: newAvatarUrl,
        },
      };

      // Email পরিবর্তন করা হলে তবেই Auth Email Update
      if (trimmedEmail !== user.email) {
        metadataUpdate.email = trimmedEmail;
      }

      const { error: authError } = await supabase.auth.updateUser(
        metadataUpdate
      );

      if (authError) throw authError;

      setAvatarFile(null);
      setAvatarUrl(newAvatarUrl);

      await refreshUser();

      setMessage(
        trimmedEmail !== user.email
          ? 'প্রোফাইল আপডেট হয়েছে। নতুন ইমেইলে Confirmation সম্পন্ন করুন।'
          : 'প্রোফাইল সফলভাবে আপডেট হয়েছে।'
      );
    } catch (err) {
      console.error('Profile update error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'প্রোফাইল আপডেট করা যায়নি।'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">

      {/* Avatar Upload */}
      <div className="flex flex-col items-center gap-3">
        <div className="relative h-24 w-24 overflow-hidden rounded-full border bg-slate-100">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Profile Avatar"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-3xl font-semibold text-slate-400">
              {(fullName || email || 'U').charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <label className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50">
          ছবি পরিবর্তন করুন

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleAvatarChange}
            className="hidden"
            disabled={loading}
          />
        </label>

        <p className="text-xs text-slate-500">
          JPG, PNG, WEBP বা GIF — সর্বোচ্চ ৫ MB
        </p>
      </div>

      {/* Full Name */}
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          পূর্ণ নাম
        </label>

        <input
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          disabled={loading}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
          placeholder="আপনার নাম লিখুন"
        />
      </div>

      {/* Email */}
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          ইমেইল
        </label>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={loading}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
          placeholder="আপনার ইমেইল"
        />

        <p className="mt-1 text-xs text-slate-500">
          ইমেইল পরিবর্তন করলে নতুন ইমেইলে Confirmation আসতে পারে।
        </p>
      </div>

      {/* Role: Read Only */}
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          Role
        </label>

        <input
          type="text"
          value={user.role}
          disabled
          className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
        />
      </div>

      {/* Messages */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading
          ? 'আপডেট হচ্ছে...'
          : 'পরিবর্তন সংরক্ষণ করুন'}
      </button>
    </form>
  );
}
