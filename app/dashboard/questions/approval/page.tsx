
"use client";

import { useCallback, useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { supabase } from "@/lib/supabaseClient";
import QuestionEditor from "@/components/QuestionEditor";

interface Question {
  id: string;
  question_text: string;
  subject: string | null;
  class: string | null;
  year: string | null;
  created_at: string | null;
  created_by: string | null;
}

export default function QuestionApprovalPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [processingId, setProcessingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingHtml, setEditingHtml] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  // Admin এবং Super Admin-এর অনুমতি যাচাই
  const verifyAdminAccess = useCallback(async () => {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("প্রথমে Admin অ্যাকাউন্টে লগইন করুন।");
    }

    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("role, status")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      throw new Error("আপনার অ্যাকাউন্টের তথ্য পাওয়া যায়নি।");
    }

    if (
      !["admin", "super_admin"].includes(profile.role) ||
      profile.status !== "active"
    ) {
      throw new Error(
        "শুধু Active Admin অথবা Super Admin এই পেজ ব্যবহার করতে পারবেন।"
      );
    }

    return user;
  }, []);

  // Pending প্রশ্ন লোড
  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      await verifyAdminAccess();

      const { data, error: queryError } = await supabase
        .from("questions")
        .select(
          "id, question_text, subject, class, year, created_at, created_by"
        )
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (queryError) throw queryError;

      setQuestions((data || []) as Question[]);
      setEditingId(null);
      setEditingHtml("");
    } catch (err) {
      console.error(err);

      setError(
        err instanceof Error
          ? err.message
          : "প্রশ্নের তালিকা লোড করা যায়নি।"
      );

      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }, [verifyAdminAccess]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  // নিরাপদ HTML
  function getSafeHtml(html: string) {
    if (typeof window === "undefined") return "";

    return DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
    });
  }

  // সম্পাদনা শুরু
  function startEditing(question: Question) {
    setError("");
    setMessage("");
    setEditingId(question.id);
    setEditingHtml(question.question_text || "");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // সম্পাদনা বাতিল
  function cancelEditing() {
    setEditingId(null);
    setEditingHtml("");
    setError("");
    setMessage("");
  }

  // সম্পাদিত প্রশ্ন সংরক্ষণ
  async function saveEditedQuestion(questionId: string) {
    if (!editingHtml.trim()) {
      setError("প্রশ্নের লেখা খালি রাখা যাবে না।");
      return;
    }

    const confirmation = window.confirm(
      "সম্পাদিত প্রশ্নটি সংরক্ষণ করতে চান?"
    );

    if (!confirmation) return;

    setSavingId(questionId);
    setError("");
    setMessage("");

    try {
      await verifyAdminAccess();

      const safeHtml = DOMPurify.sanitize(editingHtml, {
        USE_PROFILES: { html: true },
      });

      const { data, error: updateError } = await supabase
        .from("questions")
        .update({
          question_text: safeHtml,
        })
        .eq("id", questionId)
        .eq("status", "pending")
        .select("id, question_text");

      if (updateError) throw updateError;

      if (!data || data.length === 0) {
        throw new Error(
          "প্রশ্ন সংরক্ষণ করা যায়নি। প্রশ্নটি Pending আছে কি না অথবা আপনার অনুমতি আছে কি না যাচাই করুন।"
        );
      }

      setQuestions((previous) =>
        previous.map((question) =>
          question.id === questionId
            ? {
                ...question,
                question_text: data[0].question_text,
              }
            : question
        )
      );

      setEditingId(null);
      setEditingHtml("");
      setMessage("প্রশ্নের সম্পাদিত পরিবর্তন সফলভাবে সংরক্ষণ হয়েছে।");
    } catch (err) {
      console.error(err);

      setError(
        err instanceof Error
          ? err.message
          : "প্রশ্ন সংরক্ষণ করা যায়নি।"
      );
    } finally {
      setSavingId(null);
    }
  }

  // অনুমোদন অথবা বাতিল
  async function updateStatus(
    questionId: string,
    status: "approved" | "rejected"
  ) {
    if (editingId === questionId) {
      setError(
        "প্রথমে সম্পাদনা সংরক্ষণ করুন অথবা সম্পাদনা বাতিল করুন।"
      );
      return;
    }

    const confirmation =
      status === "approved"
        ? "আপনি কি এই প্রশ্নটি অনুমোদন করতে চান?"
        : "আপনি কি এই প্রশ্নটি বাতিল করতে চান?";

    if (!window.confirm(confirmation)) return;

    setProcessingId(questionId);
    setMessage("");
    setError("");

    try {
      await verifyAdminAccess();

      const { data, error: updateError } = await supabase
        .from("questions")
        .update({ status })
        .eq("id", questionId)
        .eq("status", "pending")
        .select("id");

      if (updateError) {
        // Supabase/PostgREST error-এর আসল তথ্য আলাদা করে লগ ও UI-তে দেখানো হবে।
        console.error("QUESTION STATUS UPDATE ERROR", {
          message: updateError.message,
          code: updateError.code,
          details: updateError.details,
          hint: updateError.hint,
        });

        const errorDetails = [
          updateError.message,
          updateError.details,
          updateError.hint,
          updateError.code ? `Code: ${updateError.code}` : "",
        ]
          .filter(Boolean)
          .join(" | ");

        throw new Error(
          errorDetails || "ডাটাবেস প্রশ্নের অবস্থা পরিবর্তন করতে পারেনি।"
        );
      }

      if (!data || data.length === 0) {
        throw new Error(
          "কোনো প্রশ্ন আপডেট হয়নি। প্রশ্নটি Pending আছে কি না এবং Admin অনুমতি/RLS Policy ঠিক আছে কি না যাচাই করুন।"
        );
      }

      setQuestions((previous) =>
        previous.filter((question) => question.id !== questionId)
      );

      setMessage(
        status === "approved"
          ? "প্রশ্নটি সফলভাবে অনুমোদিত হয়েছে।"
          : "প্রশ্নটি বাতিল করা হয়েছে।"
      );
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : "প্রশ্নের অবস্থা পরিবর্তন করা যায়নি।";

      console.error("STATUS UPDATE FAILED:", errorMessage, err);
      setError(errorMessage);
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-3 sm:p-6">
      <style jsx global>{`
        /* শুধু Read-only A4 Preview */
        .approval-a4-viewport {
          width: 100%;
          overflow-x: auto;
          overflow-y: visible;
          background: #e5e7eb;
          padding: 12px;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-x: contain;
        }

        .approval-a4-page {
          box-sizing: border-box;
          width: 210mm;
          min-width: 210mm;
          min-height: 297mm;
          margin: 0 auto;
          padding: 14mm;
          background: #ffffff;
          color: #111827;
          font-family:
            "Noto Serif Bengali", "Noto Naskh Arabic", "Amiri",
            "Noto Nastaliq Urdu", serif;
          font-size: 16px;
          line-height: 1.9;
          overflow-wrap: anywhere;
          word-break: normal;
          box-shadow: 0 2px 12px rgba(0, 0, 0, 0.14);
        }

        .approval-a4-page * {
          box-sizing: border-box;
        }

        .approval-a4-page p {
          margin: 0.5em 0;
        }

        .approval-a4-page h1 {
          font-size: 1.8em;
          font-weight: 700;
          line-height: 1.5;
          margin: 0.5em 0;
        }

        .approval-a4-page h2 {
          font-size: 1.5em;
          font-weight: 700;
          line-height: 1.5;
          margin: 0.5em 0;
        }

        .approval-a4-page h3 {
          font-size: 1.25em;
          font-weight: 700;
          line-height: 1.5;
          margin: 0.5em 0;
        }

        .approval-a4-page ul,
        .approval-a4-page ol {
          padding-left: 2em;
          margin: 0.5em 0;
        }

        .approval-a4-page ul {
          list-style: disc;
        }

        .approval-a4-page ol {
          list-style: decimal;
        }

        .approval-a4-page table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          margin: 0.8em 0;
        }

        .approval-a4-page th,
        .approval-a4-page td {
          border: 1px solid #374151;
          padding: 6px 8px;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .approval-a4-page img {
          max-width: 100%;
          height: auto;
        }

        .approval-a4-page [dir="rtl"] {
          direction: rtl;
          text-align: right;
        }

        .approval-a4-page [dir="ltr"] {
          direction: ltr;
          text-align: left;
        }

        .approval-a4-page blockquote {
          border-left: 3px solid #9ca3af;
          margin: 1em 0;
          padding-left: 1em;
        }

        .approval-a4-page strong,
        .approval-a4-page b {
          font-weight: 700;
        }

        .approval-a4-page u {
          text-decoration: underline;
        }

        .approval-a4-page hr {
          border: 0;
          border-top: 1px solid #9ca3af;
          margin: 1em 0;
        }

        @media (max-width: 640px) {
          .approval-a4-viewport {
            padding: 8px;
          }

          .approval-a4-page {
            margin-left: 0;
            margin-right: 0;
          }
        }
      `}</style>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
            প্রশ্ন অনুমোদন
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            প্রশ্ন যাচাই, সম্পাদনা ও অনুমোদন করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadQuestions()}
          disabled={loading || !!savingId || !!processingId}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-white dark:hover:bg-gray-800"
        >
          {loading ? "লোড হচ্ছে..." : "রিফ্রেশ"}
        </button>
      </div>

      {/* Messages */}
      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="rounded-xl border p-10 text-center text-gray-500 dark:border-gray-700">
          প্রশ্ন লোড হচ্ছে...
        </div>
      ) : error && questions.length === 0 ? null : questions.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-900">
          <p className="font-semibold text-gray-700 dark:text-gray-200">
            কোনো Pending প্রশ্ন নেই।
          </p>
        </div>
      ) : (
        <>
          <div className="text-sm text-gray-600 dark:text-gray-300">
            অনুমোদনের অপেক্ষায়:{" "}
            <strong>{questions.length}টি প্রশ্ন</strong>
          </div>

          <div className="space-y-6">
            {questions.map((question, index) => {
              const isEditing = editingId === question.id;
              const isSaving = savingId === question.id;
              const isProcessing = processingId === question.id;

              return (
                <article
                  key={question.id}
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
                >
                  {/* Question Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4 dark:border-gray-700">
                    <div className="min-w-0">
                      <h2 className="font-semibold text-gray-800 dark:text-white">
                        প্রশ্ন #{index + 1}
                      </h2>

                      <p className="mt-2 break-words text-sm font-semibold leading-relaxed text-gray-700 dark:text-gray-200">
                        {[
                          question.subject,
                          question.class,
                          question.year,
                        ]
                          .filter(Boolean)
                          .join(" — ") || "প্রশ্নের তথ্য পাওয়া যায়নি"}
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full bg-yellow-100 px-3 py-1 text-xs font-semibold text-yellow-800">
                      Pending
                    </span>
                  </div>

                  {/* Question Body */}
                  <div className="space-y-4 p-3 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                        {isEditing
                          ? "প্রশ্ন সম্পাদনা"
                          : "প্রশ্নের মূল ফরম্যাটে Preview"}
                      </h3>

                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => startEditing(question)}
                          disabled={!!editingId || !!processingId || !!savingId}
                          className="rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950"
                        >
                          এডিট করুন
                        </button>
                      )}
                    </div>

                    {/* A4 Preview */}
                    {!isEditing && (
                      <div className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
                        <div className="approval-a4-viewport">
                          <div
                            className="approval-a4-page"
                            dangerouslySetInnerHTML={{
                              __html: getSafeHtml(question.question_text),
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Editor: QuestionEditor-এর নিজস্ব A4 layout ব্যবহার হবে */}
                    {isEditing && (
                      <div className="w-full min-w-0 space-y-3">
                        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
                          সম্পাদনা শেষ করে পরিবর্তন সংরক্ষণ করুন। সংরক্ষণ না
                          করে অনুমোদন দেওয়া যাবে না।
                        </div>

                        <div className="w-full min-w-0 overflow-hidden rounded-lg border border-gray-300 bg-gray-100 dark:border-gray-700 dark:bg-gray-800">
                          <div className="w-full min-w-0">
                            <QuestionEditor
                              key={question.id}
                              content={editingHtml}
                              editable={!isSaving}
                              onChange={(html) => setEditingHtml(html)}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-3">
                          <button
                            type="button"
                            onClick={cancelEditing}
                            disabled={isSaving}
                            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                          >
                            বাতিল
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void saveEditedQuestion(question.id)
                            }
                            disabled={isSaving || !editingHtml.trim()}
                            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {isSaving
                              ? "সংরক্ষণ হচ্ছে..."
                              : "পরিবর্তন সংরক্ষণ"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Date */}
                    {question.created_at && (
                      <p className="text-xs text-gray-400">
                        জমার তারিখ:{" "}
                        {new Date(question.created_at).toLocaleString("bn-BD")}
                      </p>
                    )}
                  </div>

                  {/* Approval Actions */}
                  {!isEditing && (
                    <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
                      <button
                        type="button"
                        onClick={() =>
                          void updateStatus(question.id, "rejected")
                        }
                        disabled={isProcessing || !!editingId || !!savingId}
                        className="rounded-lg border border-red-300 px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950"
                      >
                        {isProcessing ? "অপেক্ষা করুন..." : "বাতিল"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void updateStatus(question.id, "approved")
                        }
                        disabled={isProcessing || !!editingId || !!savingId}
                        className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        {isProcessing
                          ? "অপেক্ষা করুন..."
                          : "অনুমোদন করুন"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
