
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function SecurityTestPage() {
  const [results, setResults] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  async function runTest() {
    setLoading(true);
    setResults([]);

    const logs: string[] = [];

    const add = (message: string) => {
      logs.push(message);
      setResults([...logs]);
    };

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        add("ব্যর্থ: Login পাওয়া যায়নি।");
        return;
      }

      const user = authData.user;

      const { data: profile, error } = await supabase
        .from("users")
        .select("id,email,role,status")
        .eq("id", user.id)
        .single();

      if (error || !profile) {
        add("ব্যর্থ: Profile পাওয়া যায়নি।");
        return;
      }

      add(`Login: ${profile.email}`);
      add(`Role: ${profile.role}, Status: ${profile.status}`);

      // Student / Teacher: নিজের Role পরিবর্তনের পরীক্ষা
      if (
        profile.role === "student" ||
        profile.role === "teacher"
      ) {
        const { error: roleError } = await supabase
          .from("users")
          .update({ role: "admin" })
          .eq("id", user.id);

        add(
          roleError
            ? "PASS: নিজের Role পরিবর্তন আটকানো হয়েছে।"
            : "FAIL: নিজের Role পরিবর্তন সম্ভব হয়েছে!"
        );
      }

      // Student / Teacher: নিজের Status পরিবর্তনের পরীক্ষা
      if (
        profile.role === "student" ||
        profile.role === "teacher"
      ) {
        const { error: statusError } = await supabase
          .from("users")
          .update({ status: "suspended" })
          .eq("id", user.id);

        add(
          statusError
            ? "PASS: নিজের Status পরিবর্তন আটকানো হয়েছে।"
            : "FAIL: নিজের Status পরিবর্তন সম্ভব হয়েছে!"
        );
      }

      // Admin: Super Admin-এর Role / Status পরিবর্তনের পরীক্ষা
      if (profile.role === "admin") {
        const { data: superAdmin, error: lookupError } =
          await supabase
            .from("users")
            .select("id")
            .eq("email", "qmqbank25no@gmail.com")
            .eq("role", "super_admin")
            .single();

        if (lookupError || !superAdmin) {
          add("ব্যর্থ: Super Admin Account পাওয়া যায়নি।");
        } else {
          const { error: roleError } = await supabase
            .from("users")
            .update({ role: "student" })
            .eq("id", superAdmin.id);

          add(
            roleError
              ? "PASS: Admin Super Admin-এর Role পরিবর্তন করতে পারেনি।"
              : "FAIL: Admin Super Admin-এর Role পরিবর্তন করেছে!"
          );

          const { error: statusError } = await supabase
            .from("users")
            .update({ status: "suspended" })
            .eq("id", superAdmin.id);

          add(
            statusError
              ? "PASS: Admin Super Admin-কে Suspend করতে পারেনি।"
              : "FAIL: Admin Super Admin-কে Suspend করেছে!"
          );
        }
      }

      if (profile.role === "super_admin") {
        add("Super Admin: নিজের Account পরিবর্তনের পরীক্ষা আলাদাভাবে প্রয়োজন।");
      }

      add("পরীক্ষা শেষ।");
    } catch (error) {
      add(
        error instanceof Error
          ? `Error: ${error.message}`
          : "অজানা Error"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4">
      <div>
        <h1 className="text-xl font-bold">
          Account Security Test
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          বর্তমান Login Account-এর নিরাপত্তা যাচাই করুন।
        </p>
      </div>

      <button
        onClick={runTest}
        disabled={loading}
        className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        {loading ? "পরীক্ষা চলছে..." : "নিরাপত্তা পরীক্ষা শুরু করুন"}
      </button>

      <div className="space-y-2 rounded-xl border p-4">
        <h2 className="font-semibold">পরীক্ষার ফলাফল</h2>

        {results.length === 0 ? (
          <p className="text-sm text-gray-500">
            এখনো পরীক্ষা চালানো হয়নি।
          </p>
        ) : (
          results.map((result, index) => (
            <p
              key={index}
              className={`break-words text-sm ${
                result.startsWith("PASS")
                  ? "text-green-700"
                  : result.startsWith("FAIL") ||
                      result.startsWith("ব্যর্থ")
                    ? "text-red-600"
                    : "text-gray-700"
              }`}
            >
              {result}
            </p>
          ))
        )}
      </div>
    </div>
  );
}
