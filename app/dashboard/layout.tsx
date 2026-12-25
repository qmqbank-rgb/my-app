
"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import {
  FiMenu,
  FiX,
  FiHome,
  FiUser,
  FiBookOpen,
  FiPlusCircle,
  FiLogOut,
  FiCheckCircle,
  FiUsers,
  FiShield,
  FiClock,
  FiSettings,
} from "react-icons/fi";

type UserRole =
  | "admin"
  | "super_admin"
  | "teacher"
  | "student"
  | null;

interface MenuItem {
  name: string;
  href: string;
  icon: React.ReactNode;
  badge?: number;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [role, setRole] = useState<UserRole>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);

  const [pendingTeachers, setPendingTeachers] = useState(0);
  const [pendingQuestions, setPendingQuestions] = useState(0);

  const loadUser = useCallback(async () => {
    setRoleLoading(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setRole(null);
        setStatus(null);
        return;
      }

      const { data, error } = await supabase
        .from("users")
        .select("role,status")
        .eq("id", user.id)
        .maybeSingle();

      if (error) throw error;

      const validRoles: UserRole[] = [
        "admin",
        "super_admin",
        "teacher",
        "student",
      ];

      const userRole = validRoles.includes(data?.role as UserRole)
        ? (data?.role as UserRole)
        : null;

      setRole(userRole);
      setStatus(data?.status ?? null);
    } catch (error) {
      console.error("User loading error:", error);
      setRole(null);
      setStatus(null);
    } finally {
      setRoleLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadUser();
    });

    return () => subscription.unsubscribe();
  }, [loadUser]);

  const isActiveAccount = status === "active";

  const isAdmin =
    isActiveAccount &&
    (role === "admin" || role === "super_admin");

  const isSuperAdmin =
    isActiveAccount && role === "super_admin";

  const isApprovedTeacher =
    role === "teacher" &&
    (status === "approved" || status === "active");

  const isStudent =
    role === "student" && isActiveAccount;

  const hasDashboardAccess =
    isAdmin || isApprovedTeacher || isStudent;

  const loadPendingCounts = useCallback(async () => {
    if (!isAdmin) {
      setPendingTeachers(0);
      setPendingQuestions(0);
      return;
    }

    const [teacherResult, questionResult] = await Promise.all([
      supabase
        .from("users")
        .select("id", { count: "exact", head: true })
        .eq("role", "teacher")
        .eq("status", "pending"),

      supabase
        .from("questions")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
    ]);

    if (teacherResult.error) {
      console.error(
        "Pending teacher count error:",
        teacherResult.error
      );
    } else {
      setPendingTeachers(teacherResult.count ?? 0);
    }

    if (questionResult.error) {
      console.error(
        "Pending question count error:",
        questionResult.error
      );
    } else {
      setPendingQuestions(questionResult.count ?? 0);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      setPendingTeachers(0);
      setPendingQuestions(0);
      return;
    }

    void loadPendingCounts();

    const channel = supabase
      .channel("admin-pending-counts")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "users",
        },
        () => {
          void loadPendingCounts();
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
          void loadPendingCounts();
        }
      )
      .subscribe((channelStatus) => {
        if (channelStatus === "SUBSCRIBED") {
          void loadPendingCounts();
        }
      });

    const handleRefresh = () => {
      if (document.visibilityState === "visible") {
        void loadPendingCounts();
      }
    };

    window.addEventListener("focus", handleRefresh);
    document.addEventListener("visibilitychange", handleRefresh);

    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadPendingCounts();
      }
    }, 10000);

    return () => {
      window.removeEventListener("focus", handleRefresh);
      document.removeEventListener(
        "visibilitychange",
        handleRefresh
      );

      window.clearInterval(refreshInterval);
      void supabase.removeChannel(channel);
    };
  }, [isAdmin, loadPendingCounts, pathname]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  const isWithin = (basePath: string) =>
    pathname === basePath || pathname.startsWith(basePath + "/");

  const canAccessCurrentRoute = (() => {
    if (!hasDashboardAccess) return false;

    if (
      pathname === "/dashboard" ||
      isWithin("/dashboard/profile")
    ) {
      return true;
    }

    if (isStudent) {
      return (
        pathname === "/dashboard/questions" ||
        isWithin("/dashboard/questions/library") ||
        isWithin("/dashboard/security-test")
      );
    }

    if (isApprovedTeacher) {
      return (
        pathname === "/dashboard/questions" ||
        isWithin("/dashboard/questions/new") ||
        isWithin("/dashboard/questions/library") ||
        isWithin("/dashboard/security-test")
      );
    }

    if (isAdmin) {
      const adminPaths = [
        "/dashboard/overview",
        "/dashboard/settings",
        "/dashboard/transactions",
        "/dashboard/users",
        "/dashboard/question-access",
        "/dashboard/question-settings",
        "/dashboard/security-test",
      ];

      if (isSuperAdmin) {
        adminPaths.push("/dashboard/admins");
      }

      return (
        isWithin("/dashboard/questions") ||
        adminPaths.some((path) => isWithin(path))
      );
    }

    return false;
  })();

  useEffect(() => {
    if (roleLoading) return;

    if (!role) {
      router.replace("/login");
      return;
    }

    if (!canAccessCurrentRoute) {
      router.replace("/dashboard");
    }
  }, [
    roleLoading,
    role,
    status,
    pathname,
    canAccessCurrentRoute,
    router,
  ]);

  const menuItems: MenuItem[] = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: <FiHome />,
    },

    ...(isAdmin || isApprovedTeacher
      ? [
          {
            name: "নতুন প্রশ্ন যোগ",
            href: "/dashboard/questions/new",
            icon: <FiPlusCircle />,
          },
        ]
      : []),

    ...(isAdmin || isApprovedTeacher
      ? [
          {
            name: "প্রশ্নসমূহ",
            href: "/dashboard/questions",
            icon: <FiBookOpen />,
          },
        ]
      : []),

    ...(isAdmin
      ? [
          {
            name: "প্রশ্ন অনুমোদন",
            href: "/dashboard/questions/approval",
            icon: <FiCheckCircle />,
            badge: pendingQuestions,
          },
        ]
      : []),

    ...(isStudent || isAdmin || isApprovedTeacher
      ? [
          {
            name: "প্রশ্ন লাইব্রেরি",
            href: "/dashboard/questions/library",
            icon: <FiBookOpen />,
          },
        ]
      : []),

    ...(isAdmin
      ? [
          {
            name: "Teacher ও User",
            href: "/dashboard/users",
            icon: <FiUsers />,
            badge: pendingTeachers,
          },
        ]
      : []),

    ...(isSuperAdmin
      ? [
          {
            name: "Admin Management",
            href: "/dashboard/admins",
            icon: <FiShield />,
          },
        ]
      : []),

    ...(isAdmin
      ? [
          {
            name: "প্রশ্ন দেখার সময় নিয়ন্ত্রণ",
            href: "/dashboard/question-access",
            icon: <FiClock />,
          },
        ]
      : []),

    ...(isAdmin
      ? [
          {
            name: "প্রশ্ন ব্যাংক সেটিংস",
            href: "/dashboard/question-settings",
            icon: <FiSettings />,
          },
        ]
      : []),

    {
      name: "Profile",
      href: "/dashboard/profile",
      icon: <FiUser />,
    },
  ];

  const roleLabel = roleLoading
    ? "লোড হচ্ছে..."
    : role === "super_admin"
      ? isSuperAdmin
        ? "Super Admin"
        : "Super Admin — Inactive"
      : role === "admin"
        ? isAdmin
          ? "Admin"
          : "Admin — Inactive"
        : role === "teacher"
          ? isApprovedTeacher
            ? "Teacher"
            : status === "rejected"
              ? "Teacher — Rejected"
              : "Teacher — Pending"
          : role === "student"
            ? isStudent
              ? "Student"
              : "Student — Inactive"
            : "User";

  // Account loading screen
  if (roleLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="text-center">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-gray-300 border-t-green-600" />
          <p className="text-sm text-gray-600 dark:text-gray-300">
            অ্যাকাউন্ট যাচাই হচ্ছে...
          </p>
        </div>
      </div>
    );
  }

  if (!role || !canAccessCurrentRoute) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="text-center">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-gray-300 border-t-green-600" />
          <p className="text-sm text-gray-600 dark:text-gray-300">
            প্রবেশাধিকার যাচাই হচ্ছে...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="flex min-h-screen bg-gray-100 dark:bg-gray-900">

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-20 flex h-dvh w-64 flex-col overflow-hidden bg-white p-6 shadow-lg transition-transform duration-300 dark:bg-gray-800 md:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="mb-8 flex shrink-0 items-center justify-between">
            <h1 className="text-2xl font-bold text-green-600 dark:text-green-400">
              QmqBank
            </h1>

            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700 md:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <FiX size={24} />
            </button>
          </div>

          <div className="mb-5 shrink-0 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:bg-gray-700 dark:text-gray-300">
            {roleLabel}
          </div>

          {!hasDashboardAccess && (
            <div className="mb-4 shrink-0 rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-xs text-yellow-800 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-200">
              {role === "teacher" && status === "pending"
                ? "আপনার শিক্ষক অ্যাকাউন্ট অনুমোদনের অপেক্ষায় আছে।"
                : "আপনার অ্যাকাউন্ট বর্তমানে সক্রিয় নেই।"}
            </div>
          )}

          {/* Scrollable Menu */}
          <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1 pb-3 [scrollbar-width:thin]">
            {menuItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" &&
                  pathname.startsWith(item.href + "/"));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center justify-between gap-3 rounded-lg p-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-green-600 text-white"
                      : "text-gray-700 hover:bg-green-50 dark:text-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    {item.icon}
                    <span>{item.name}</span>
                  </span>

                  {typeof item.badge === "number" &&
                    item.badge > 0 && (
                      <span
                        className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-red-600 px-2 text-xs font-bold text-white"
                        aria-label={`${item.badge}টি অপেক্ষমাণ`}
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                </Link>
              );
            })}
          </nav>

          {/* Fixed Bottom Actions */}
          <div className="mt-3 shrink-0 space-y-3 border-t border-gray-200 pt-3 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 transition hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              {darkMode ? "Light Mode" : "Dark Mode"}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-500 px-3 py-2 text-sm text-white transition hover:bg-red-600"
            >
              <FiLogOut />
              Logout
            </button>
          </div>
        </aside>

        {/* Sidebar Overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-10 bg-black/50 md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col md:ml-64">

          {/* Mobile Fixed Header */}
          <header className="fixed inset-x-0 top-0 z-50 flex h-16 w-full items-center justify-between bg-white px-4 shadow-md dark:bg-gray-800 md:hidden">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="relative z-[60] flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-gray-800 hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700"
            >
              <FiMenu size={28} />
            </button>

            <h1 className="text-xl font-bold text-green-600 dark:text-green-400">
              QmqBank
            </h1>

            <div className="h-11 w-11 shrink-0" />
          </header>

          {/* Main Content */}
          <main className="min-w-0 flex-1 overflow-x-clip px-4 pb-4 pt-20 md:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
