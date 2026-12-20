
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DOMPurify from "dompurify";
import { supabase } from "@/lib/supabaseClient";

interface Question {
  id: string;
  title: string | null;
  question_text: string;
  subject: string | null;
  class: string | null;
  year: string | null;
  status: string | null;
  created_at: string | null;
  created_by: string | null;
}

interface LockMessage {
  lock_message_title: string;
  lock_message: string;
}

export default function QuestionsPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");
  const [lockMessage, setLockMessage] = useState<LockMessage | null>(null);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    null
  );

  useEffect(() => {
    void fetchQuestions();
  }, []);

  async function fetchQuestions() {
    setLoading(true);
    setError("");
    setLockMessage(null);
    setQuestions([]);
    setExpandedQuestionId(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("প্রথমে লগইন করুন।");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("role, status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        setError("ব্যবহারকারীর তথ্য পাওয়া যায়নি।");
        return;
      }

      const userRole = profile.role as string;
      const userStatus = profile.status as string;

      setRole(userRole);

      const isAdmin =
        (userRole === "admin" || userRole === "super_admin") &&
        userStatus === "active";

      const isTeacher =
        userRole === "teacher" &&
        (userStatus === "approved" || userStatus === "active");

      const isStudent =
        userRole === "student" && userStatus === "active";

      if (!isAdmin && !isTeacher && !isStudent) {
        setError("আপনার এই পেজ দেখার অনুমতি নেই।");
        return;
      }

      // Student-এর জন্য প্রশ্ন দেখার Lock পরীক্ষা।
      if (isStudent) {
        const { data: messageData, error: messageError } =
          await supabase.rpc("get_student_question_lock_message");

        if (messageError) {
          console.error("Lock message error:", messageError);
          setError(
            "প্রশ্ন দেখার অবস্থা যাচাই করা যায়নি। পরে আবার চেষ্টা করুন।"
          );
          return;
        }

        const messageRow = Array.isArray(messageData)
          ? messageData[0]
          : messageData;

        if (messageRow) {
          setLockMessage({
            lock_message_title:
              messageRow.lock_message_title ||
              "প্রশ্ন দেখা সাময়িকভাবে বন্ধ",
            lock_message:
              messageRow.lock_message ||
              "বিশেষ কারণে বর্তমানে প্রশ্ন দেখা সাময়িকভাবে বন্ধ রাখা হয়েছে।",
          });
          return;
        }
      }

      let query = supabase
        .from("questions")
        .select(
          "id, title, question_text, subject, class, year, status, created_at, created_by"
        )
        .order("created_at", { ascending: false });

      if (isTeacher) {
        query = query.eq("created_by", user.id);
      } else if (isStudent) {
        query = query.eq("status", "approved");
      }

      const { data, error: queryError } = await query;

      if (queryError) throw queryError;

      setQuestions((data || []) as Question[]);
    } catch (err) {
      console.error("Questions loading error:", err);
      setError("প্রশ্নের তালিকা লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }

  function getStatus(status: string | null) {
    switch (status) {
      case "approved":
        return {
          label: "অনুমোদিত",
          style: "bg-green-100 text-green-700",
        };

      case "rejected":
        return {
          label: "বাতিল",
          style: "bg-red-100 text-red-700",
        };

      default:
        return {
          label: "অনুমোদনের অপেক্ষায়",
          style: "bg-yellow-100 text-yellow-700",
        };
    }
  }

  function toggleQuestion(id: string) {
    setExpandedQuestionId((current) => (current === id ? null : id));
  }

  // Loading
  if (loading) {
    return (
      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <div className="rounded-xl border bg-white p-8 text-center text-gray-500 dark:border-gray-700 dark:bg-gray-900">
          প্রশ্ন লোড হচ্ছে...
        </div>
      </main>
    );
  }

  // Student Lock Screen
  if (lockMessage && role === "student") {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-3xl items-center justify-center p-4">
        <section className="w-full rounded-2xl border border-orange-200 bg-white p-6 shadow-sm dark:border-orange-900 dark:bg-gray-900 sm:p-10">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-300">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>

          <div className="text-center">
            <span className="inline-block rounded-full bg-orange-100 px-4 py-1.5 text-xs font-semibold text-orange-700 dark:bg-orange-950 dark:text-orange-300">
              প্রশ্ন দেখা বন্ধ
            </span>

            <h1 className="mt-5 text-2xl font-bold text-gray-900 dark:text-white">
              {lockMessage.lock_message_title}
            </h1>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-8 text-gray-600 dark:text-gray-300">
              {lockMessage.lock_message}
            </p>

            <p className="mt-6 text-xs text-gray-400">
              অনুগ্রহ করে কর্তৃপক্ষের নির্দেশনার জন্য অপেক্ষা করুন।
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl p-3 sm:p-6">
      <style jsx global>{`
        .question-a4-viewport {
          width: 100%;
          overflow-x: auto;
          overflow-y: hidden;
          background: #e5e7eb;
          padding: 16px;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-x: contain;
        }

        .question-a4-page {
          box-sizing: border-box;
          width: 210mm;
          min-width: 210mm;
          min-height: 297mm;
          margin: 0 auto;
          padding: 14mm;
          background-color: #ffffff;
          background-image: linear-gradient(
            to bottom,
            transparent calc(297mm - 1px),
            #cbd5e1 297mm
          );
          background-size: 100% 297mm;
          background-repeat: repeat-y;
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

        .question-a4-page * {
          box-sizing: border-box;
        }

        .question-a4-page p {
          margin-top: 0;
          margin-bottom: 0.65em;
        }

        .question-a4-page h1 {
          font-size: 1.8em;
          font-weight: 700;
          line-height: 1.5;
          margin: 0.5em 0;
        }

        .question-a4-page h2 {
          font-size: 1.5em;
          font-weight: 700;
          line-height: 1.5;
          margin: 0.5em 0;
        }

        .question-a4-page h3 {
          font-size: 1.25em;
          font-weight: 700;
          line-height: 1.5;
          margin: 0.5em 0;
        }

        .question-a4-page strong,
        .question-a4-page b {
          font-weight: 700;
        }

        .question-a4-page em,
        .question-a4-page i {
          font-style: italic;
        }

        .question-a4-page u {
          text-decoration: underline;
        }

        .question-a4-page ul,
        .question-a4-page ol {
          padding-left: 2em;
          margin: 0.5em 0;
        }

        .question-a4-page li {
          margin: 0.2em 0;
        }

        .question-a4-page blockquote {
          border-left: 3px solid #9ca3af;
          margin: 1em 0;
          padding-left: 1em;
        }

        .question-a4-page table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          margin: 0.8em 0;
        }

        .question-a4-page th,
        .question-a4-page td {
          border: 1px solid #374151;
          padding: 6px 8px;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .question-a4-page th {
          font-weight: 700;
        }

        .question-a4-page img {
          max-width: 100%;
          height: auto;
          display: inline-block;
        }

        .question-a4-page [dir="rtl"] {
          direction: rtl;
          text-align: right;
        }

        .question-a4-page [dir="ltr"] {
          direction: ltr;
          text-align: left;
        }

        .question-a4-page mark {
          background: #fef08a;
          color: #111827;
        }

        .question-a4-page hr {
          border: 0;
          border-top: 1px solid #9ca3af;
          margin: 1em 0;
        }

        @media (max-width: 640px) {
          .question-a4-viewport {
            padding: 8px;
          }

          .question-a4-page {
            margin-left: 0;
            margin-right: 0;
          }
        }

        @media print {
          .question-a4-viewport {
            overflow: visible !important;
            padding: 0 !important;
            background: white !important;
          }

          .question-a4-page {
            width: 210mm !important;
            min-width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
            প্রশ্নসমূহ
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            শিরোনামে ক্লিক করে সম্পূর্ণ প্রশ্ন দেখুন
          </p>
        </div>

        {(role === "teacher" ||
          role === "admin" ||
          role === "super_admin") && (
          <Link
            href="/dashboard/questions/new"
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            + নতুন প্রশ্ন
          </Link>
        )}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-900">
          <p className="font-medium text-gray-700 dark:text-gray-200">
            কোনো প্রশ্ন পাওয়া যায়নি।
          </p>

          {(role === "teacher" ||
            role === "admin" ||
            role === "super_admin") && (
            <Link
              href="/dashboard/questions/new"
              className="mt-4 inline-block text-sm font-semibold text-blue-600 hover:underline"
            >
              প্রথম প্রশ্ন তৈরি করুন
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
          <div className="border-b border-gray-200 px-4 py-3 dark:border-gray-700">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              মোট প্রশ্ন: <strong>{questions.length}</strong>
            </p>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {questions.map((question, index) => {
              const status = getStatus(question.status);
              const isExpanded = expandedQuestionId === question.id;

              const heading = [
                question.subject,
                question.class,
                question.year,
              ]
                .filter((value) => value && value.trim())
                .join(" — ");

              return (
                <article key={question.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-gray-400">
                      প্রশ্ন #{index + 1}
                    </span>

                    {role !== "student" && (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${status.style}`}
                      >
                        {status.label}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleQuestion(question.id)}
                    aria-expanded={isExpanded}
                    className="mt-3 flex w-full items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-4 text-left transition hover:border-blue-300 hover:bg-blue-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:border-blue-700 dark:hover:bg-gray-800"
                  >
                    <span className="min-w-0 flex-1 whitespace-normal break-words text-base font-semibold leading-relaxed text-gray-800 dark:text-white">
                      {heading || "প্রশ্নের তথ্য পাওয়া যায়নি"}
                    </span>

                    <svg
                      className={`h-5 w-5 shrink-0 text-gray-500 transition-transform ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>

                  {question.created_at && (
                    <p className="mt-2 text-xs text-gray-400">
                      জমার তারিখ:{" "}
                      {new Date(question.created_at).toLocaleDateString(
                        "bn-BD"
                      )}
                    </p>
                  )}

                  {isExpanded && (
                    <section className="mt-5 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
                      <div className="question-a4-viewport">
                        <div
                          className="question-a4-page"
                          dangerouslySetInnerHTML={{
                            __html: DOMPurify.sanitize(
                              question.question_text || "",
                              {
                                USE_PROFILES: { html: true },
                              }
                            ),
                          }}
                        />
                      </div>
                    </section>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}
