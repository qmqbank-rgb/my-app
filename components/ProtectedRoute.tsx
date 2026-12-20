
"use client";

import { ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type UserRole = "student" | "teacher" | "admin" | "super_admin";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const allowedRolesKey = allowedRoles?.join(",") ?? "";

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      setLoading(true);
      setAuthorized(false);

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session) {
          router.replace("/login");
          return;
        }

        const { data: profile, error } = await supabase
          .from("users")
          .select("id, role, status")
          .eq("id", session.user.id)
          .maybeSingle();

        if (error) throw error;

        const validRoles: UserRole[] = [
          "student",
          "teacher",
          "admin",
          "super_admin",
        ];

        if (!profile || !validRoles.includes(profile.role as UserRole)) {
          router.replace("/unauthorized");
          return;
        }

        if (profile.status === "suspended" || profile.status === "rejected") {
          router.replace("/unauthorized");
          return;
        }

        const isActive =
          profile.status === "active" || profile.status === "approved";

        if (
          (profile.role === "admin" || profile.role === "super_admin") &&
          profile.status !== "active"
        ) {
          router.replace("/unauthorized");
          return;
        }

        const isPendingTeacher =
          profile.role === "teacher" && !isActive;

        if (
          isPendingTeacher &&
          pathname !== "/dashboard" &&
          pathname !== "/dashboard/profile"
        ) {
          router.replace("/dashboard");
          return;
        }

        if (
          allowedRolesKey &&
          !allowedRolesKey.split(",").includes(profile.role)
        ) {
          router.replace("/unauthorized");
          return;
        }

        if (active) {
          setAuthorized(true);
          setLoading(false);
        }
      } catch (error) {
        console.error("ProtectedRoute error:", error);
        if (active) router.replace("/unauthorized");
      }
    };

    void checkSession();

    return () => {
      active = false;
    };
  }, [router, pathname, allowedRolesKey]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-gray-500">
        যাচাই করা হচ্ছে...
      </div>
    );
  }

  if (!authorized) return null;

  return <>{children}</>;
}
