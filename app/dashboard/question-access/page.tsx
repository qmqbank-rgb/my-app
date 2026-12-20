
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface LockSettings {
  enabled: boolean;
  starts_at: string | null;
  ends_at: string | null;
  updated_at: string | null;
  lock_message_title: string;
  lock_message: string;
}

const DEFAULT_TITLE = "প্রশ্ন দেখা সাময়িকভাবে বন্ধ";

const DEFAULT_MESSAGE =
  "প্রিয় শিক্ষার্থী, বিশেষ কারণে বর্তমানে প্রশ্ন দেখা সাময়িকভাবে বন্ধ রাখা হয়েছে। নির্ধারিত সময় শেষে আবার প্রশ্ন দেখতে পারবে। ধন্যবাদ।";

function toLocalInput(value: string | null) {
  if (!value) return "";

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
}

function toISOString(value: string) {
  return value ? new Date(value).toISOString() : null;
}

export default function QuestionAccessPage() {
  const [settings, setSettings] = useState<LockSettings | null>(null);

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [enabled, setEnabled] = useState(false);

  const [messageTitle, setMessageTitle] = useState(DEFAULT_TITLE);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase.rpc(
      "get_student_question_lock"
    );

    if (error) {
      setError("সেটিংস লোড করা যায়নি: " + error.message);
      setLoading(false);
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;

    if (row) {
      const value: LockSettings = {
        enabled: row.enabled,
        starts_at: row.starts_at,
        ends_at: row.ends_at,
        updated_at: row.updated_at,
        lock_message_title:
          row.lock_message_title || DEFAULT_TITLE,
        lock_message: row.lock_message || DEFAULT_MESSAGE,
      };

      setSettings(value);
      setEnabled(value.enabled);
      setStart(toLocalInput(value.starts_at));
      setEnd(toLocalInput(value.ends_at));
      setMessageTitle(value.lock_message_title);
      setMessage(value.lock_message);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSave() {
    setError("");
    setSuccess("");

    if (enabled && (!start || !end)) {
      setError("লক চালু করতে শুরুর ও শেষের সময় দিতে হবে।");
      return;
    }

    if (enabled && new Date(start) >= new Date(end)) {
      setError("শেষের সময় শুরুর সময়ের পরে হতে হবে।");
      return;
    }

    if (!messageTitle.trim()) {
      setError("মেসেজের শিরোনাম লিখুন।");
      return;
    }

    if (messageTitle.length > 150) {
      setError("শিরোনাম সর্বোচ্চ ১৫০ অক্ষরের হতে পারবে।");
      return;
    }

    if (!message.trim()) {
      setError("Student-এর জন্য বিস্তারিত মেসেজ লিখুন।");
      return;
    }

    if (message.length > 3000) {
      setError("মেসেজ সর্বোচ্চ ৩০০০ অক্ষরের হতে পারবে।");
      return;
    }

    setSaving(true);

    const { error } = await supabase.rpc(
      "set_student_question_lock",
      {
        p_enabled: enabled,
        p_starts_at: toISOString(start),
        p_ends_at: toISOString(end),
        p_message_title: messageTitle.trim(),
        p_message: message.trim(),
      }
    );

    if (error) {
      setError("সেটিংস সংরক্ষণ হয়নি: " + error.message);
      setSaving(false);
      return;
    }

    setSuccess("প্রশ্ন দেখার নিয়ন্ত্রণ সফলভাবে সংরক্ষণ হয়েছে।");

    await loadSettings();
    setSaving(false);
  }

  const now = Date.now();

  const startTime = settings?.starts_at
    ? new Date(settings.starts_at).getTime()
    : null;

  const endTime = settings?.ends_at
    ? new Date(settings.ends_at).getTime()
    : null;

  const isLocked =
    settings?.enabled === true &&
    startTime !== null &&
    endTime !== null &&
    now >= startTime &&
    now < endTime;

  const isScheduled =
    settings?.enabled === true &&
    startTime !== null &&
    now < startTime;

  const isExpired =
    settings?.enabled === true &&
    endTime !== null &&
    now >= endTime;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          প্রশ্ন দেখার সময় নিয়ন্ত্রণ
        </h1>

        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          নির্দিষ্ট সময়ে Student-দের প্রশ্ন দেখা বন্ধ রাখুন এবং
          তাদের জন্য নিজের মতো বার্তা লিখুন।
        </p>
      </div>

      {/* Current Status */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
          বর্তমান অবস্থা
        </h2>

        {loading ? (
          <p className="text-sm text-gray-500">লোড হচ্ছে...</p>
        ) : isLocked ? (
          <div className="rounded-lg bg-red-50 p-4 text-red-700 dark:bg-red-950 dark:text-red-300">
            <p className="font-bold">লক চালু আছে</p>
            <p className="mt-1 text-sm">
              বর্তমানে Student-রা কোনো প্রশ্ন দেখতে পারবে না।
            </p>
          </div>
        ) : isScheduled ? (
          <div className="rounded-lg bg-blue-50 p-4 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            <p className="font-bold">লক নির্ধারিত আছে</p>
            <p className="mt-1 text-sm">
              নির্ধারিত শুরুর সময়ে স্বয়ংক্রিয়ভাবে লক চালু হবে।
            </p>
          </div>
        ) : isExpired ? (
          <div className="rounded-lg bg-gray-100 p-4 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
            <p className="font-bold">নির্ধারিত সময় শেষ</p>
            <p className="mt-1 text-sm">
              Student-রা আবার প্রশ্ন দেখতে পারবে।
            </p>
          </div>
        ) : (
          <div className="rounded-lg bg-green-50 p-4 text-green-700 dark:bg-green-950 dark:text-green-300">
            <p className="font-bold">লক বন্ধ</p>
            <p className="mt-1 text-sm">
              Student-রা অনুমোদিত প্রশ্ন দেখতে পারবে।
            </p>
          </div>
        )}
      </section>

      {/* Lock Settings */}
      <section className="space-y-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          লক সেটিংস
        </h2>

        {/* Enable Switch */}
        <div className="flex items-center justify-between gap-4 rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
          <div>
            <p className="font-semibold text-gray-900 dark:text-white">
              Student-এর প্রশ্ন দেখা বন্ধ করুন
            </p>

            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              চালু করলে নির্ধারিত সময় অনুযায়ী লক কার্যকর হবে।
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEnabled(!enabled)}
            disabled={loading || saving}
            aria-label="লক চালু বা বন্ধ করুন"
            aria-pressed={enabled}
            className={`relative h-7 w-14 shrink-0 rounded-full transition disabled:opacity-50 ${
              enabled ? "bg-blue-600" : "bg-gray-300"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
                enabled ? "left-8" : "left-1"
              }`}
            />
          </button>
        </div>

        {/* Date and Time */}
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              লক শুরুর তারিখ ও সময়
            </label>

            <input
              type="datetime-local"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              disabled={loading || saving}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              লক শেষের তারিখ ও সময়
            </label>

            <input
              type="datetime-local"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              disabled={loading || saving}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            />
          </div>
        </div>

        <div className="border-t border-gray-200 pt-5 dark:border-gray-700">
          <h2 className="mb-1 text-lg font-semibold text-gray-900 dark:text-white">
            Student-এর জন্য প্রদর্শিত মেসেজ
          </h2>

          <p className="mb-5 text-xs text-gray-500 dark:text-gray-400">
            লক চলাকালে Student এই শিরোনাম ও বার্তা দেখতে পাবে।
          </p>

          {/* Message Title */}
          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="lock-title"
                className="text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                মেসেজের শিরোনাম
              </label>

              <span className="text-xs text-gray-400">
                {messageTitle.length}/150
              </span>
            </div>

            <input
              id="lock-title"
              type="text"
              maxLength={150}
              value={messageTitle}
              onChange={(e) => setMessageTitle(e.target.value)}
              disabled={loading || saving}
              placeholder="যেমন: পরীক্ষার প্রস্তুতি চলছে"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900 outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            />
          </div>

          {/* Message Body */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="lock-message"
                className="text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                বিস্তারিত মেসেজ
              </label>

              <span className="text-xs text-gray-400">
                {message.length}/3000
              </span>
            </div>

            <textarea
              id="lock-message"
              rows={5}
              maxLength={3000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={loading || saving}
              placeholder="Student-দের জন্য বিস্তারিত নির্দেশনা লিখুন..."
              className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm leading-7 text-gray-900 outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            />
          </div>
        </div>

        {/* Student Preview */}
        <div>
          <h3 className="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
            Student-এর স্ক্রিনে মেসেজের নমুনা
          </h3>

          <div className="rounded-xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-900 dark:bg-orange-950/40">
            <div className="mb-3 flex items-center gap-2 text-orange-700 dark:text-orange-300">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900">
                <span className="text-xl">🔒</span>
              </span>

              <span className="text-sm font-semibold">
                প্রশ্ন দেখা বন্ধ
              </span>
            </div>

            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              {messageTitle || DEFAULT_TITLE}
            </h3>

            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-gray-700 dark:text-gray-300">
              {message || DEFAULT_MESSAGE}
            </p>
          </div>
        </div>

        {/* Error and Success */}
        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
            {success}
          </div>
        )}

        {/* Save */}
        <button
          type="button"
          onClick={handleSave}
          disabled={loading || saving}
          className="w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {saving ? "সংরক্ষণ হচ্ছে..." : "সেটিংস সংরক্ষণ করুন"}
        </button>

        <p className="text-xs text-gray-500 dark:text-gray-400">
          সময় আপনার কম্পিউটারের স্থানীয় টাইমজোন অনুযায়ী নির্ধারিত হবে।
          নির্ধারিত শেষ সময় পার হলে লক স্বয়ংক্রিয়ভাবে শেষ হবে।
        </p>
      </section>
    </div>
  );
}
