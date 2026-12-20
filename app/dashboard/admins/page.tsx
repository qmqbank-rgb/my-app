
"use client";

import { useCallback, useEffect, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { supabase } from "@/lib/supabaseClient";

interface Account {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  status: string;
  created_at: string;
  previous_role: string | null;
  previous_status: string | null;
}

type AdminAction = "grant" | "revoke" | "suspend" | "activate";

function AdminsContent() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  const notify = (text: string, type: "success" | "error") => {
    setMessage(text);
    setMessageType(type);
  };

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase
      .from("users")
      .select(
        "id,email,full_name,role,status,created_at,previous_role,previous_status"
      )
      .order("created_at", { ascending: false });

    if (error) {
      notify("অ্যাকাউন্ট তালিকা লোড করা যায়নি: " + error.message, "error");
    } else {
      setAccounts((data ?? []) as Account[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const runAdminAction = async (
    account: Account,
    action: AdminAction
  ) => {
    const labels: Record<AdminAction, string> = {
      grant: "Admin ক্ষমতা প্রদান",
      revoke: "Admin ক্ষমতা বাতিল",
      suspend: "Admin অ্যাকাউন্ট স্থগিত",
      activate: "Admin অ্যাকাউন্ট পুনরায় সক্রিয়",
    };

    if (!window.confirm(
      `${account.email}\n\nআপনি কি নিশ্চিত ${labels[action]} করতে চান?`
    )) {
      return;
    }

    setBusyId(account.id);
    setMessage("");

    const { error } = await supabase.rpc("set_admin_access", {
      target_user_id: account.id,
      action,
    });

    if (error) {
      notify(error.message, "error");
    } else {
      notify("পরিবর্তন সফল হয়েছে।", "success");
      await loadAccounts();
    }

    setBusyId(null);
  };

  const findAccount = async () => {
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      notify("ইমেইল লিখুন।", "error");
      return;
    }

    const account = accounts.find(
      (item) => item.email.toLowerCase() === normalizedEmail
    );

    if (!account) {
      notify(
        "এই ইমেইলে কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি।",
        "error"
      );
      return;
    }

    if (account.role === "super_admin") {
      notify("Super Admin অ্যাকাউন্ট পরিবর্তন করা যাবে না।", "error");
      return;
    }

    if (account.role === "admin") {
      notify("এই অ্যাকাউন্ট ইতিমধ্যে Admin।", "error");
      return;
    }

    if (!["student", "teacher"].includes(account.role)) {
      notify("এই অ্যাকাউন্টের Role থেকে Admin করা যাবে না।", "error");
      return;
    }

    await runAdminAction(account, "grant");
    setEmail("");
  };

  const admins = accounts.filter((account) => account.role === "admin");

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("bn-BD", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const statusLabel = (status: string) => {
    if (status === "active") return "সক্রিয়";
    if (status === "suspended") return "স্থগিত";
    if (status === "pending") return "অনুমোদনের অপেক্ষায়";
    if (status === "approved") return "অনুমোদিত";
    return status;
  };

  const roleLabel = (role: string | null) => {
    if (role === "student") return "Student";
    if (role === "teacher") return "Teacher";
    if (role === "admin") return "Admin";
    return role || "নাই";
  };

  const buttonClass =
    "rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Admin Management
        </h1>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          Super Admin এখান থেকে Admin অ্যাকাউন্ট পরিচালনা করতে পারবেন।
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-blue-50 p-4 dark:bg-blue-950/40">
            <p className="text-xs text-blue-700 dark:text-blue-300">
              মোট Admin
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-800 dark:text-blue-200">
              {admins.length}
            </p>
          </div>

          <div className="rounded-xl bg-green-50 p-4 dark:bg-green-950/40">
            <p className="text-xs text-green-700 dark:text-green-300">
              সক্রিয়
            </p>
            <p className="mt-1 text-2xl font-bold text-green-800 dark:text-green-200">
              {admins.filter((a) => a.status === "active").length}
            </p>
          </div>

          <div className="rounded-xl bg-amber-50 p-4 dark:bg-amber-950/40">
            <p className="text-xs text-amber-700 dark:text-amber-300">
              স্থগিত
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-800 dark:text-amber-200">
              {admins.filter((a) => a.status === "suspended").length}
            </p>
          </div>
        </div>
      </div>

      {message && (
        <div
          role="alert"
          className={`rounded-xl border p-4 text-sm ${
            messageType === "success"
              ? "border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-200"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
          }`}
        >
          {message}
        </div>
      )}

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          নতুন Admin তৈরি / ক্ষমতা প্রদান
        </h2>

        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          ব্যক্তিকে আগে Student বা Teacher হিসেবে নিবন্ধন করতে হবে।
          তার নিবন্ধিত ইমেইল দিয়ে Admin ক্ষমতা প্রদান করুন।
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void findAccount();
            }}
            placeholder="নিবন্ধিত ইমেইল ঠিকানা"
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-green-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
          />

          <button
            onClick={() => void findAccount()}
            disabled={!email.trim() || busyId !== null}
            className="rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
          >
            Admin ক্ষমতা দিন
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Admin তালিকা ({admins.length})
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Admin-এর আগের Role ও Status সংরক্ষিত থাকবে।
            </p>
          </div>

          <button
            onClick={() => void loadAccounts()}
            disabled={loading}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-700"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-gray-500">
            লোড হচ্ছে...
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-gray-50 text-gray-600 dark:bg-gray-700 dark:text-gray-200">
                <tr>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">বর্তমান Status</th>
                  <th className="px-4 py-3">আগের Role</th>
                  <th className="px-4 py-3">তৈরির তারিখ</th>
                  <th className="px-4 py-3">করণীয়</th>
                </tr>
              </thead>

              <tbody>
                {admins.map((admin) => (
                  <tr
                    key={admin.id}
                    className="border-t border-gray-100 dark:border-gray-700"
                  >
                    <td className="px-4 py-4">
                      <p className="font-semibold text-gray-800 dark:text-white">
                        {admin.full_name || "নাম দেওয়া হয়নি"}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {admin.email}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          admin.status === "active"
                            ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
                            : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                        }`}
                      >
                        {statusLabel(admin.status)}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-700 dark:text-gray-200">
                        {roleLabel(admin.previous_role)}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {admin.previous_status
                          ? statusLabel(admin.previous_status)
                          : "নাই"}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-gray-600 dark:text-gray-300">
                      {formatDate(admin.created_at)}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        {admin.status === "active" ? (
                          <button
                            disabled={busyId !== null}
                            onClick={() =>
                              void runAdminAction(admin, "suspend")
                            }
                            className={`${buttonClass} border border-amber-300 text-amber-700 hover:bg-amber-50`}
                          >
                            সাময়িক স্থগিত
                          </button>
                        ) : (
                          <button
                            disabled={busyId !== null}
                            onClick={() =>
                              void runAdminAction(admin, "activate")
                            }
                            className={`${buttonClass} bg-green-600 text-white hover:bg-green-700`}
                          >
                            পুনরায় সক্রিয়
                          </button>
                        )}

                        <button
                          disabled={busyId !== null}
                          onClick={() =>
                            void runAdminAction(admin, "revoke")
                          }
                          className={`${buttonClass} bg-red-600 text-white hover:bg-red-700`}
                        >
                          Admin ক্ষমতা বাতিল
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {admins.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      কোনো Admin পাওয়া যায়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default function AdminsPage() {
  return (
    <ProtectedRoute allowedRoles={["super_admin"]}>
      <AdminsContent />
    </ProtectedRoute>
  );
}
