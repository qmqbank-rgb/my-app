
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import { supabase } from "@/lib/supabaseClient";
import ActivityLog from "@/components/ActivityLog";
import {
  FiBookOpen,
  FiPlusCircle,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiFileText,
  FiArrowRight,
  FiUsers,
  FiRefreshCw,
  FiAlertCircle,
} from "react-icons/fi";

interface User {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  status: string;
  created_at?: string;
}

interface Question {
  id: string;
  subject: string | null;
  class: string | null;
  year: string | null;
  status: string | null;
  created_at: string | null;
}

function formatDate(date: string | null | undefined) {
  if (!date) return "নাই";

  return new Date(date).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function DashboardContent() {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [pendingTeachers, setPendingTeachers] = useState<User[]>([]);
  const [pendingQuestions, setPendingQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const router = useRouter();

  const isAdmin =
    user?.role === "admin" || user?.role === "super_admin";

  const loadAdminData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);

    try {
      const [usersResult, questionsResult] = await Promise.all([
        supabase
          .from("users")
          .select("id,email,full_name,role,status,created_at")
          .order("created_at", { ascending: false }),

        supabase
          .from("questions")
          .select("id,subject,class,year,status,created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: false }),
      ]);

      if (usersResult.error) throw usersResult.error;
      if (questionsResult.error) throw questionsResult.error;

      const allUsers = (usersResult.data ?? []) as User[];
      const allPendingQuestions = (questionsResult.data ?? []) as Question[];

      setUsers(allUsers);

      setPendingTeachers(
        allUsers.filter(
          (item) =>
            item.role === "teacher" && item.status === "pending"
        )
      );

      setPendingQuestions(allPendingQuestions);
    } catch (err) {
      console.error("Admin overview error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Dashboard-এর তথ্য লোড করা যায়নি।"
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const initialize = async () => {
      try {
        setError("");

        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authUser) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("users")
          .select("id,email,full_name,role,status,created_at")
          .eq("id", authUser.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!profile) throw new Error("আপনার User Profile পাওয়া যায়নি।");

        if (!active) return;

        const currentUser = profile as User;
        setUser(currentUser);

        // Pending Teacher-এর জন্য সীমিত Dashboard
        if (
          currentUser.role === "teacher" &&
          !["approved", "active"].includes(currentUser.status)
        ) {
          return;
        }

        // Approved Teacher-এর নিজের প্রশ্ন
        if (currentUser.role === "teacher") {
          const { data, error } = await supabase
            .from("questions")
            .select("id,subject,class,year,status,created_at")
            .eq("created_by", authUser.id)
            .order("created_at", { ascending: false });

          if (error) throw error;

          if (active) setQuestions((data ?? []) as Question[]);
        }

        // Admin এবং Super Admin-এর Overview
        if (
          currentUser.role === "admin" ||
          currentUser.role === "super_admin"
        ) {
          await loadAdminData(true);

          if (!active) return;

          const channel = supabase
            .channel("admin-dashboard-overview")
            .on(
              "postgres_changes",
              {
                event: "*",
                schema: "public",
                table: "users",
              },
              () => {
                if (active) void loadAdminData(true);
              }
            )
            .on(
              "postgres_changes",
              {
                event: "*",
                schema: "public",
                table: "questions",
              },
              () => {
                if (active) void loadAdminData(true);
              }
            )
            .subscribe();

          const handleFocus = () => {
            if (active) void loadAdminData(true);
          };

          window.addEventListener("focus", handleFocus);

          // Cleanup
          cleanupRealtime = () => {
            window.removeEventListener("focus", handleFocus);
            void supabase.removeChannel(channel);
          };
        }
      } catch (err) {
        console.error("Dashboard error:", err);

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Dashboard লোড করা যায়নি।"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    let cleanupRealtime: (() => void) | null = null;

    void initialize();

    return () => {
      active = false;
      cleanupRealtime?.();
    };
  }, [router, loadAdminData]);

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-sm text-gray-500">
        Dashboard লোড হচ্ছে...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-white p-6 text-center shadow-sm dark:bg-gray-800">
        <h2 className="font-bold text-red-600">সমস্যা হয়েছে</h2>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          {error}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white"
        >
          আবার চেষ্টা করুন
        </button>
      </div>
    );
  }

  if (!user) return null;

  const displayName = user.full_name || user.email;

  // STUDENT
  if (user.role === "student") {
    return (
      <main className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm dark:bg-gray-800">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            স্বাগতম, {displayName}
          </h1>
          <p className="mt-2 text-sm text-gray-500">{user.email}</p>
          <p className="mt-1 text-sm font-semibold text-blue-600">
            Student
          </p>
        </div>

        <Link
          href="/dashboard/questions/library"
          className="flex items-center justify-between rounded-xl bg-blue-600 p-6 text-white shadow-sm hover:bg-blue-700"
        >
          <div className="flex items-center gap-4">
            <FiBookOpen size={30} />
            <div>
              <h2 className="font-bold">প্রশ্ন লাইব্রেরি</h2>
              <p className="mt-1 text-sm text-blue-100">
                অনুমোদিত প্রশ্নসমূহ দেখুন
              </p>
            </div>
          </div>
          <FiArrowRight size={22} />
        </Link>
      </main>
    );
  }

  // PENDING TEACHER
  if (
    user.role === "teacher" &&
    !["approved", "active"].includes(user.status)
  ) {
    return (
      <main className="mx-auto max-w-3xl">
        <div className="rounded-xl border border-amber-200 bg-white p-8 text-center shadow-sm dark:border-amber-900 dark:bg-gray-800">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950">
            <FiClock size={32} />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            অ্যাকাউন্ট অনুমোদনের অপেক্ষায়
          </h1>

          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-gray-600 dark:text-gray-300">
            আপনার Teacher অ্যাকাউন্ট নিবন্ধন সম্পন্ন হয়েছে। Admin
            অনুমোদন দিলে আপনি প্রশ্ন তৈরি ও অন্যান্য Teacher সুবিধা
            ব্যবহার করতে পারবেন।
          </p>

          <div className="mt-6 rounded-lg bg-gray-50 p-4 text-left text-sm dark:bg-gray-700">
            <p>নাম: {user.full_name || "নাই"}</p>
            <p className="mt-2">Email: {user.email}</p>
            <p className="mt-2">
              অবস্থা:{" "}
              <span className="font-semibold text-amber-600">
                অনুমোদনের অপেক্ষায়
              </span>
            </p>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
          >
            অনুমোদনের অবস্থা যাচাই
          </button>
        </div>
      </main>
    );
  }

  // APPROVED TEACHER
  if (user.role === "teacher") {
    const stats = [
      {
        title: "মোট প্রশ্ন",
        value: questions.length,
        icon: <FiFileText size={23} />,
        color: "text-blue-600",
        bg: "bg-blue-50 dark:bg-blue-950",
      },
      {
        title: "অপেক্ষমাণ",
        value: questions.filter((q) => q.status === "pending").length,
        icon: <FiClock size={23} />,
        color: "text-amber-600",
        bg: "bg-amber-50 dark:bg-amber-950",
      },
      {
        title: "অনুমোদিত",
        value: questions.filter((q) => q.status === "approved").length,
        icon: <FiCheckCircle size={23} />,
        color: "text-green-600",
        bg: "bg-green-50 dark:bg-green-950",
      },
      {
        title: "বাতিল",
        value: questions.filter((q) => q.status === "rejected").length,
        icon: <FiXCircle size={23} />,
        color: "text-red-600",
        bg: "bg-red-50 dark:bg-red-950",
      },
    ];

    return (
      <main className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-6 shadow-sm dark:bg-gray-800">
          <div>
            <p className="text-sm font-medium text-green-600">
              Teacher Dashboard
            </p>
            <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
              স্বাগতম, {displayName}
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              আপনার প্রশ্ন ও কার্যক্রমের সংক্ষিপ্ত বিবরণ।
            </p>
          </div>

          <Link
            href="/dashboard/questions/new"
            className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700"
          >
            <FiPlusCircle size={18} />
            নতুন প্রশ্ন তৈরি করুন
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.title}
              className="rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">
                    {stat.value}
                  </p>
                </div>
                <div className={`rounded-xl p-3 ${stat.bg} ${stat.color}`}>
                  {stat.icon}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Link
            href="/dashboard/questions"
            className="flex items-center justify-between rounded-xl border bg-white p-5 hover:border-green-400 dark:border-gray-700 dark:bg-gray-800"
          >
            <span className="flex items-center gap-3">
              <FiFileText size={24} className="text-blue-600" />
              <span className="font-semibold text-gray-900 dark:text-white">
                আমার প্রশ্নসমূহ
              </span>
            </span>
            <FiArrowRight />
          </Link>

          <Link
            href="/dashboard/questions/library"
            className="flex items-center justify-between rounded-xl border bg-white p-5 hover:border-green-400 dark:border-gray-700 dark:bg-gray-800"
          >
            <span className="flex items-center gap-3">
              <FiBookOpen size={24} className="text-green-600" />
              <span className="font-semibold text-gray-900 dark:text-white">
                প্রশ্ন লাইব্রেরি
              </span>
            </span>
            <FiArrowRight />
          </Link>
        </div>

        <div className="overflow-hidden rounded-xl bg-white shadow-sm dark:bg-gray-800">
          <div className="border-b p-5 dark:border-gray-700">
            <h2 className="font-bold text-gray-900 dark:text-white">
              আমার সাম্প্রতিক প্রশ্ন
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-5 py-3">বিষয়</th>
                  <th className="px-5 py-3">জামাত</th>
                  <th className="px-5 py-3">শিক্ষাবর্ষ</th>
                  <th className="px-5 py-3">অবস্থা</th>
                </tr>
              </thead>
              <tbody>
                {questions.slice(0, 5).map((q) => (
                  <tr key={q.id} className="border-t dark:border-gray-700">
                    <td className="px-5 py-4">{q.subject || "নাই"}</td>
                    <td className="px-5 py-4">{q.class || "নাই"}</td>
                    <td className="px-5 py-4">{q.year || "নাই"}</td>
                    <td className="px-5 py-4">{q.status || "pending"}</td>
                  </tr>
                ))}
                {questions.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-gray-500"
                    >
                      এখনো কোনো প্রশ্ন জমা দেননি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    );
  }

  // ADMIN + SUPER ADMIN
  const isSuperAdmin = user.role === "super_admin";

  const totalStudents = users.filter((u) => u.role === "student").length;
  const totalTeachers = users.filter((u) => u.role === "teacher").length;
  const totalAdmins = users.filter(
    (u) => u.role === "admin" || u.role === "super_admin"
  ).length;

  return (
    <main className="mx-auto max-w-7xl space-y-6">
      {/* Welcome */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-6 shadow-sm dark:bg-gray-800">
        <div>
          <p className="text-sm font-semibold text-green-600">
          প্রশাসনিক ড্যাশবোর্ড
          </p>
          <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            স্বাগতম, {displayName}
          </h1>
          <p className="mt-2 text-sm text-gray-500">{user.email}</p>
        </div>

        <button
          onClick={() => void loadAdminData(false)}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
        >
          <FiRefreshCw className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "আপডেট হচ্ছে..." : "রিফ্রেশ"}
        </button>
      </div>

      {/* Pending Overview */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              অপেক্ষমাণ কার্যক্রম
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              যেসব আবেদন ও প্রশ্নে Admin-এর পদক্ষেপ প্রয়োজন।
            </p>
          </div>

          <span className="flex items-center gap-1.5 text-xs font-medium text-green-600">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
            Realtime সক্রিয়
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Pending Teachers */}
          <div className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm dark:border-amber-900 dark:bg-gray-800">
            <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50 p-5 dark:border-amber-900 dark:bg-amber-950/40">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-amber-100 p-3 text-amber-700 dark:bg-amber-900">
                  <FiUsers size={23} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white">
                    Teacher আবেদন
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    অনুমোদনের অপেক্ষায়
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-3xl font-bold text-amber-600">
                  {pendingTeachers.length}
                </p>
                <p className="text-xs text-gray-500">টি আবেদন</p>
              </div>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {pendingTeachers.slice(0, 5).map((teacher) => (
                <div
                  key={teacher.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-800 dark:text-white">
                      {teacher.full_name || "নাম দেওয়া হয়নি"}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {teacher.email}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900 dark:text-amber-200">
                    অপেক্ষমাণ
                  </span>
                </div>
              ))}

              {pendingTeachers.length === 0 && (
                <div className="px-5 py-8 text-center">
                  <FiCheckCircle className="mx-auto text-2xl text-green-500" />
                  <p className="mt-2 text-sm text-gray-500">
                    কোনো অপেক্ষমাণ Teacher আবেদন নেই।
                  </p>
                </div>
              )}
            </div>

            {pendingTeachers.length > 5 && (
              <p className="px-5 py-2 text-xs text-gray-500">
                আরও {pendingTeachers.length - 5}টি আবেদন রয়েছে।
              </p>
            )}

            <div className="border-t border-gray-100 p-4 dark:border-gray-700">
              <Link
                href="/dashboard/users"
                className="flex items-center justify-between rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
              >
                আবেদন দেখুন ও অনুমোদন দিন
                <FiArrowRight />
              </Link>
            </div>
          </div>

          {/* Pending Questions */}
          <div className="overflow-hidden rounded-xl border border-blue-200 bg-white shadow-sm dark:border-blue-900 dark:bg-gray-800">
            <div className="flex items-center justify-between border-b border-blue-100 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/40">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-blue-100 p-3 text-blue-700 dark:bg-blue-900">
                  <FiFileText size={23} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white">
                    প্রশ্ন অনুমোদন
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    পর্যালোচনার অপেক্ষায়
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-3xl font-bold text-blue-600">
                  {pendingQuestions.length}
                </p>
                <p className="text-xs text-gray-500">টি প্রশ্ন</p>
              </div>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {pendingQuestions.slice(0, 5).map((question) => (
                <div
                  key={question.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-800 dark:text-white">
                      {question.subject || "বিষয় উল্লেখ নেই"}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      জামাত: {question.class || "নাই"} · শিক্ষাবর্ষ:{" "}
                      {question.year || "নাই"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700 dark:bg-blue-900 dark:text-blue-200">
                    অপেক্ষমাণ
                  </span>
                </div>
              ))}

              {pendingQuestions.length === 0 && (
                <div className="px-5 py-8 text-center">
                  <FiCheckCircle className="mx-auto text-2xl text-green-500" />
                  <p className="mt-2 text-sm text-gray-500">
                    কোনো অপেক্ষমাণ প্রশ্ন নেই।
                  </p>
                </div>
              )}
            </div>

            {pendingQuestions.length > 5 && (
              <p className="px-5 py-2 text-xs text-gray-500">
                আরও {pendingQuestions.length - 5}টি প্রশ্ন রয়েছে।
              </p>
            )}

            <div className="border-t border-gray-100 p-4 dark:border-gray-700">
              <Link
                href="/dashboard/questions/approval"
                className="flex items-center justify-between rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                প্রশ্ন দেখুন ও অনুমোদন দিন
                <FiArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Summary */}
      <section>
        <h2 className="mb-4 text-lg font-bold text-gray-900 dark:text-white">
          ব্যবহারকারীর সারসংক্ষেপ
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              title: "মোট ব্যবহারকারী",
              value: users.length,
              icon: <FiUsers size={23} />,
              color: "text-blue-600",
              bg: "bg-blue-50 dark:bg-blue-950",
            },
            {
              title: "Student",
              value: totalStudents,
              icon: <FiBookOpen size={23} />,
              color: "text-green-600",
              bg: "bg-green-50 dark:bg-green-950",
            },
            {
              title: "Teacher",
              value: totalTeachers,
              icon: <FiUsers size={23} />,
              color: "text-purple-600",
              bg: "bg-purple-50 dark:bg-purple-950",
            },
            {
              title: "Admin",
              value: totalAdmins,
              icon: <FiCheckCircle size={23} />,
              color: "text-indigo-600",
              bg: "bg-indigo-50 dark:bg-indigo-950",
            },
          ].map((stat) => (
            <div
              key={stat.title}
              className="rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">
                    {stat.value}
                  </p>
                </div>
                <div className={`rounded-xl p-3 ${stat.bg} ${stat.color}`}>
                  {stat.icon}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Management Links */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href="/dashboard/questions/approval"
          className="flex items-center justify-between rounded-xl bg-white p-5 shadow-sm hover:shadow-md dark:bg-gray-800"
        >
          <span className="flex items-center gap-3">
            <FiCheckCircle size={25} className="text-green-600" />
            <span>
              <span className="block font-semibold text-gray-900 dark:text-white">
                প্রশ্ন অনুমোদন
              </span>
              <span className="mt-1 block text-xs text-gray-500">
                {pendingQuestions.length}টি অপেক্ষমাণ
              </span>
            </span>
          </span>
          <FiArrowRight />
        </Link>

        <Link
          href="/dashboard/users"
          className="flex items-center justify-between rounded-xl bg-white p-5 shadow-sm hover:shadow-md dark:bg-gray-800"
        >
          <span className="flex items-center gap-3">
            <FiUsers size={25} className="text-blue-600" />
            <span>
              <span className="block font-semibold text-gray-900 dark:text-white">
                Teacher ও User Management
              </span>
              <span className="mt-1 block text-xs text-gray-500">
                {pendingTeachers.length}টি অপেক্ষমাণ আবেদন
              </span>
            </span>
          </span>
          <FiArrowRight />
        </Link>

        {isSuperAdmin && (
          <Link
            href="/dashboard/admins"
            className="flex items-center justify-between rounded-xl bg-white p-5 shadow-sm hover:shadow-md dark:bg-gray-800"
          >
            <span className="flex items-center gap-3">
              <FiUsers size={25} className="text-purple-600" />
              <span className="font-semibold text-gray-900 dark:text-white">
                Admin Management
              </span>
            </span>
            <FiArrowRight />
          </Link>
        )}
      </section>

      {/* Recent Activity Log */}
      <ActivityLog />

      {/* User List */}
      <section className="overflow-hidden rounded-xl bg-white shadow-sm dark:bg-gray-800">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5 dark:border-gray-700">
          <div>
            <h2 className="font-bold text-gray-900 dark:text-white">
              ব্যবহারকারীর তালিকা ({users.length})
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              সর্বশেষ নিবন্ধিত ব্যবহারকারীরা আগে দেখানো হয়েছে।
            </p>
          </div>

          <Link
            href="/dashboard/users"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            সব ব্যবহারকারী দেখুন
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-3">নাম ও Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">নিবন্ধনের তারিখ</th>
              </tr>
            </thead>
            <tbody>
              {users.slice(0, 10).map((u) => (
                <tr key={u.id} className="border-t dark:border-gray-700">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800 dark:text-white">
                      {u.full_name || "নাই"}
                    </p>
                    <p className="text-xs text-gray-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">{u.role}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        u.status === "pending"
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200"
                          : u.status === "approved" || u.status === "active"
                            ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200"
                            : u.status === "rejected" || u.status === "suspended"
                              ? "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200"
                              : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"
                      }`}
                    >
                      {u.status || "নাই"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {formatDate(u.created_at)}
                  </td>
                </tr>
              ))}

              {users.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    কোনো ব্যবহারকারী পাওয়া যায়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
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
