
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import {
  FiActivity,
  FiFileText,
  FiUserCheck,
  FiRefreshCw,
  FiClock,
  FiAlertCircle,
} from "react-icons/fi";

interface Activity {
  id: string;
  event_type: string;
  actor_name: string | null;
  actor_email: string | null;
  target_name: string | null;
  target_email: string | null;
  description: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ActivityLog() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadActivities = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);

    try {
      setError("");

      const { data, error: queryError } = await supabase
        .from("activity_logs")
        .select(
          "id,event_type,actor_name,actor_email,target_name,target_email,description,details,created_at"
        )
        .order("created_at", { ascending: false })
        .limit(10);

      if (queryError) throw queryError;

      setActivities((data ?? []) as Activity[]);
    } catch (err) {
      console.error("Activity Log error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "কার্যক্রমের তথ্য লোড করা যায়নি।"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadActivities();

    const channel = supabase
      .channel("dashboard-activity-log")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "activity_logs",
        },
        () => {
          void loadActivities();
        }
      )
      .subscribe();

    const handleFocus = () => {
      void loadActivities();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
      void supabase.removeChannel(channel);
    };
  }, [loadActivities]);

  return (
    <section className="overflow-hidden rounded-xl bg-white shadow-sm dark:bg-gray-800">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-purple-50 p-3 text-purple-600 dark:bg-purple-950">
            <FiActivity size={22} />
          </div>

          <div>
            <h2 className="font-bold text-gray-900 dark:text-white">
              সাম্প্রতিক কার্যক্রম
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              সর্বশেষ ১০টি Admin ও Teacher কার্যক্রম
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadActivities(true)}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <FiRefreshCw
            className={refreshing ? "animate-spin" : ""}
          />
          রিফ্রেশ
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-gray-500">
          কার্যক্রম লোড হচ্ছে...
        </div>
      ) : error ? (
        <div className="p-6 text-center">
          <FiAlertCircle className="mx-auto text-2xl text-red-500" />
          <p className="mt-2 text-sm font-medium text-red-600">
            কার্যক্রম লোড করা যায়নি
          </p>
          <p className="mt-1 break-all text-xs text-gray-500">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void loadActivities(true)}
            className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : activities.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <FiClock className="mx-auto text-3xl text-gray-300" />
          <p className="mt-3 text-sm font-medium text-gray-600 dark:text-gray-300">
            এখনো কোনো কার্যক্রম রেকর্ড হয়নি।
          </p>
          <p className="mt-1 text-xs text-gray-400">
            নতুন প্রশ্ন জমা বা Teacher অনুমোদন হলে এখানে দেখা যাবে।
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {activities.map((activity) => {
            const isApproval =
              activity.event_type === "teacher_approved";

            return (
              <div
                key={activity.id}
                className="flex gap-3 px-5 py-4"
              >
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    isApproval
                      ? "bg-green-50 text-green-600 dark:bg-green-950"
                      : "bg-blue-50 text-blue-600 dark:bg-blue-950"
                  }`}
                >
                  {isApproval ? (
                    <FiUserCheck size={20} />
                  ) : (
                    <FiFileText size={20} />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-800 dark:text-white">
                    {activity.description}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    করেছেন: {activity.actor_name || "নাই"}
                    {activity.actor_email
                      ? ` (${activity.actor_email})`
                      : ""}
                  </p>

                  {(activity.target_name || activity.target_email) && (
                    <p className="mt-1 text-xs text-gray-500">
                      সংশ্লিষ্ট ব্যক্তি:{" "}
                      {activity.target_name || "নাই"}
                      {activity.target_email
                        ? ` (${activity.target_email})`
                        : ""}
                    </p>
                  )}

                  {activity.details &&
  typeof activity.details === "object" &&
  (activity.details.subject ||
    activity.details.class ||
    activity.details.year) ? (
    <p className="mt-1 text-xs text-gray-500">
      {activity.details.subject
        ? `বিষয়: ${String(activity.details.subject)}`
        : ""}
      {activity.details.class
        ? ` · জামাত: ${String(activity.details.class)}`
        : ""}
      {activity.details.year
        ? ` · শিক্ষাবর্ষ: ${String(activity.details.year)}`
        : ""}
    </p>
  ) : null}

                  <p className="mt-2 flex items-center gap-1 text-[11px] text-gray-400">
                    <FiClock size={12} />
                    {formatDateTime(activity.created_at)}
                  </p>
                </div>

                <span
                  className={`h-fit shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    isApproval
                      ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200"
                      : "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200"
                  }`}
                >
                  {isApproval ? "অনুমোদন" : "প্রশ্ন জমা"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
