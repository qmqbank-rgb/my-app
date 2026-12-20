
"use client";

import { useCallback, useEffect, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { supabase } from "@/lib/supabaseClient";
import {
  FiRefreshCw,
  FiCheckCircle,
  FiXCircle,
  FiAlertCircle,
  FiX,
  FiUsers,
  FiClock,
} from "react-icons/fi";

interface Account {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  status: string;
  created_at: string;
}

interface Toast {
  type: "success" | "error";
  text: string;
}

const allowedRoles = ["admin", "super_admin"] as const;

function UsersContent() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", text: string) => {
      setToast({ type, text });
    },
    []
  );

  // Toast auto close
  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(() => {
      setToast(null);
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadAccounts = useCallback(async (showError = false) => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("users")
        .select("id,email,full_name,role,status,created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;

      setAccounts((data ?? []) as Account[]);
    } catch (error) {
      console.error("Users loading error:", error);

      if (showError) {
        showToast(
          "error",
          error instanceof Error
            ? error.message
            : "ব্যবহারকারীর তথ্য লোড করা যায়নি।"
        );
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAccounts();

    const channel = supabase
      .channel("users-management-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "users",
        },
        () => {
          void loadAccounts();
        }
      )
      .subscribe();

    const handleFocus = () => {
      void loadAccounts();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
      void supabase.removeChannel(channel);
    };
  }, [loadAccounts]);

  const changeTeacherStatus = async (
    id: string,
    status: "approved" | "rejected" | "suspended"
  ) => {
    const labels = {
      approved: "অনুমোদন",
      rejected: "বাতিল",
      suspended: "স্থগিত",
    };

    const successMessages = {
      approved: "Teacher অ্যাকাউন্ট অনুমোদন করা হয়েছে।",
      rejected: "Teacher অ্যাকাউন্ট বাতিল করা হয়েছে।",
      suspended: "Teacher অ্যাকাউন্ট স্থগিত করা হয়েছে।",
    };

    if (
      !window.confirm(
        `এই Teacher অ্যাকাউন্ট ${labels[status]} করবেন?`
      )
    ) {
      return;
    }

    setBusyId(id);

    try {
      const { error } = await supabase.rpc("set_teacher_status", {
        target_user_id: id,
        new_status: status,
      });

      if (error) throw error;

      showToast("success", successMessages[status]);

      await loadAccounts();
    } catch (error) {
      console.error("Teacher status update error:", error);

      showToast(
        "error",
        error instanceof Error
          ? error.message
          : "পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।"
      );
    } finally {
      setBusyId(null);
    }
  };

  const teachers = accounts.filter(
    (account) => account.role === "teacher"
  );

  const approvedTeachers = teachers.filter(
    (account) =>
      account.status === "approved" ||
      account.status === "active"
  ).length;

  const rejectedTeachers = teachers.filter(
    (account) => account.status === "rejected"
  ).length;

  const suspendedTeachers = teachers.filter(
    (account) => account.status === "suspended"
  ).length;

  const roleCounts = [
    { label: "Student", role: "student", color: "text-blue-600" },
    { label: "Teacher", role: "teacher", color: "text-green-600" },
    { label: "Admin", role: "admin", color: "text-purple-600" },
    {
      label: "Super Admin",
      role: "super_admin",
      color: "text-indigo-600",
    },
  ];

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200";
      case "approved":
      case "active":
        return "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200";
      case "rejected":
        return "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200";
      case "suspended":
        return "bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200";
      default:
        return "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "pending":
        return "অপেক্ষমাণ";
      case "approved":
        return "অনুমোদিত";
      case "active":
        return "সক্রিয়";
      case "rejected":
        return "বাতিল";
      case "suspended":
        return "স্থগিত";
      default:
        return status || "নাই";
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6">

      {/* Floating Toast */}
      {toast && (
        <div className="fixed right-4 top-5 z-[100] w-[calc(100%-2rem)] max-w-sm animate-in slide-in-from-top-3 duration-300">
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 shadow-xl ${
              toast.type === "success"
                ? "border-green-200 bg-white dark:border-green-900 dark:bg-gray-800"
                : "border-red-200 bg-white dark:border-red-900 dark:bg-gray-800"
            }`}
          >
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                toast.type === "success"
                  ? "bg-green-100 text-green-600 dark:bg-green-950"
                  : "bg-red-100 text-red-600 dark:bg-red-950"
              }`}
            >
              {toast.type === "success" ? (
                <FiCheckCircle size={20} />
              ) : (
                <FiAlertCircle size={20} />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p
                className={`text-sm font-bold ${
                  toast.type === "success"
                    ? "text-green-700 dark:text-green-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {toast.type === "success"
                  ? "সফল হয়েছে"
                  : "সমস্যা হয়েছে"}
              </p>

              <p className="mt-1 break-words text-sm text-gray-600 dark:text-gray-300">
                {toast.text}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-700"
              aria-label="বন্ধ করুন"
            >
              <FiX size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Teacher ও User Management
            </h1>

            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Teacher অ্যাকাউন্ট অনুমোদন, বাতিল ও স্থগিত করুন।
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAccounts(true)}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-700"
          >
            <FiRefreshCw
              className={loading ? "animate-spin" : ""}
            />
            {loading ? "লোড হচ্ছে..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Teacher Statistics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-sm dark:bg-gray-800">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              মোট Teacher
            </p>
            <FiUsers className="text-blue-500" size={20} />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            {teachers.length}
          </p>
        </div>

        <div className="rounded-xl bg-white p-4 shadow-sm dark:bg-gray-800">
          <div className="flex items-center justify-between">
            <p className="text-xs text-green-600 dark:text-green-400">
              অনুমোদিত / সক্রিয়
            </p>
            <FiCheckCircle className="text-green-500" size={20} />
          </div>
          <p className="mt-2 text-2xl font-bold text-green-700 dark:text-green-300">
            {approvedTeachers}
          </p>
        </div>

        <div className="rounded-xl bg-white p-4 shadow-sm dark:bg-gray-800">
          <div className="flex items-center justify-between">
            <p className="text-xs text-red-600 dark:text-red-400">
              বাতিল / স্থগিত
            </p>
            <FiXCircle className="text-red-500" size={20} />
          </div>
          <p className="mt-2 text-2xl font-bold text-red-700 dark:text-red-300">
            {rejectedTeachers + suspendedTeachers}
          </p>
        </div>
      </div>

      {/* Teacher List */}
      <div className="rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            Teacher তালিকা ({teachers.length})
          </h2>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            লোড হচ্ছে...
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-4 py-3">নাম ও Email</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">নিবন্ধনের তারিখ</th>
                  <th className="px-4 py-3">করণীয়</th>
                </tr>
              </thead>

              <tbody>
                {teachers.map((teacher) => (
                  <tr
                    key={teacher.id}
                    className="border-t dark:border-gray-700"
                  >
                    <td className="px-4 py-4">
                      <p className="font-semibold text-gray-800 dark:text-gray-100">
                        {teacher.full_name || "নাম দেওয়া হয়নি"}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {teacher.email}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusStyle(
                          teacher.status
                        )}`}
                      >
                        {getStatusLabel(teacher.status)}
                      </span>
                    </td>

                    <td className="px-4 py-4 text-gray-600 dark:text-gray-300">
                      {teacher.created_at
                        ? new Date(
                            teacher.created_at
                          ).toLocaleDateString("bn-BD")
                        : "নাই"}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        {teacher.status !== "approved" &&
                          teacher.status !== "active" && (
                            <button
                              disabled={busyId === teacher.id}
                              onClick={() =>
                                void changeTeacherStatus(
                                  teacher.id,
                                  "approved"
                                )
                              }
                              className="rounded-lg bg-green-600 px-3 py-2 text-xs text-white hover:bg-green-700 disabled:opacity-50"
                            >
                              {busyId === teacher.id
                                ? "অপেক্ষা..."
                                : "অনুমোদন"}
                            </button>
                          )}

                        {teacher.status !== "rejected" && (
                          <button
                            disabled={busyId === teacher.id}
                            onClick={() =>
                              void changeTeacherStatus(
                                teacher.id,
                                "rejected"
                              )
                            }
                            className="rounded-lg bg-red-600 px-3 py-2 text-xs text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            বাতিল
                          </button>
                        )}

                        {teacher.status !== "suspended" && (
                          <button
                            disabled={busyId === teacher.id}
                            onClick={() =>
                              void changeTeacherStatus(
                                teacher.id,
                                "suspended"
                              )
                            }
                            className="rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700 disabled:opacity-50"
                          >
                            স্থগিত
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {teachers.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      কোনো Teacher অ্যাকাউন্ট নেই।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* All User Statistics */}
      <div className="rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800">
        <h2 className="mb-4 text-lg font-bold text-gray-900 dark:text-white">
          মোট ব্যবহারকারী: {accounts.length}
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {roleCounts.map(({ label, role, color }) => {
            const count = accounts.filter(
              (account) => account.role === role
            ).length;

            return (
              <div
                key={role}
                className="rounded-lg bg-gray-50 p-4 dark:bg-gray-700"
              >
                <p className="text-xs text-gray-500 dark:text-gray-300">
                  {label}
                </p>

                <p
                  className={`mt-1 text-2xl font-bold ${color} dark:text-white`}
                >
                  {count}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

export default function UsersPage() {
  return (
    <ProtectedRoute allowedRoles={[...allowedRoles]}>
      <UsersContent />
    </ProtectedRoute>
  );
}
