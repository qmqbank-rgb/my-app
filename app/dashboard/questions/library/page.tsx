
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { supabase } from "@/lib/supabaseClient";

interface Department {
  id: string;
  name: string;
}

interface ClassItem {
  id: string;
  name: string;
  department_id: string;
}

interface BookItem {
  id: string;
  name: string;
  class_id: string;
}

interface AcademicYear {
  id: string;
  name: string;
  is_current: boolean;
}

interface ExamType {
  id: string;
  name: string;
}

interface Question {
  id: string;
  title: string | null;
  question_text: string;
  institution: string | null;
  department_id: string | null;
  class: string | null;
  class_id: string | null;
  subject: string | null;
  book_id: string | null;
  year: string | null;
  academic_year_id: string | null;
  exam_type: string | null;
  exam_type_id: string | null;
  created_at: string | null;
}

interface LockMessage {
  lock_message_title: string;
  lock_message: string;
}

type UserRole = "student" | "admin" | "super_admin";

function safeFileName(value: string) {
  return (
    value
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/\s+/g, "_")
      .slice(0, 80) || "question"
  );
}

export default function QuestionLibraryPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [examTypes, setExamTypes] = useState<ExamType[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lockMessage, setLockMessage] =
    useState<LockMessage | null>(null);

  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [selectedQuestion, setSelectedQuestion] =
    useState<Question | null>(null);

  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedBook, setSelectedBook] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedExamType, setSelectedExamType] = useState("");
  const [search, setSearch] = useState("");

  const isAdmin =
    userRole === "admin" || userRole === "super_admin";

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError("");
    setLockMessage(null);
    setQuestions([]);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("প্রথমে আপনার অ্যাকাউন্টে লগইন করুন।");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("role, status")
        .eq("id", user.id)
        .single();

      if (
        profileError ||
        !profile ||
        profile.status !== "active"
      ) {
        setError(
          "আপনার অ্যাকাউন্টটি সক্রিয় নয় অথবা প্রবেশের অনুমতি নেই।"
        );
        return;
      }

      const role = String(profile.role || "").toLowerCase();

      if (
        role !== "student" &&
        role !== "admin" &&
        role !== "super_admin"
      ) {
        setError("এই লাইব্রেরি দেখার অনুমতি আপনার নেই।");
        return;
      }

      setUserRole(role as UserRole);

      // শিক্ষার্থীর জন্য প্রশ্ন দেখার সময়ের লক
      if (role === "student") {
        const { data: lockData, error: lockError } =
          await supabase.rpc(
            "get_student_question_lock_message"
          );

        if (lockError) throw lockError;

        const message = Array.isArray(lockData)
          ? lockData[0]
          : null;

        if (message) {
          setLockMessage({
            lock_message_title:
              message.lock_message_title ||
              "প্রশ্ন দেখা সাময়িকভাবে বন্ধ",
            lock_message:
              message.lock_message ||
              "প্রিয় শিক্ষার্থী, বর্তমানে প্রশ্ন দেখা সাময়িকভাবে বন্ধ রাখা হয়েছে। নির্ধারিত সময় শেষে আবার প্রশ্ন দেখতে পারবে।",
          });
          return;
        }
      }

      // সব ডাটা একসঙ্গে লোড
      const [
        questionResult,
        departmentResult,
        classResult,
        bookResult,
        yearResult,
        examTypeResult,
      ] = await Promise.all([
        supabase
          .from("questions")
          .select(
            "id,title,question_text,institution,department_id,class,class_id,subject,book_id,year,academic_year_id,exam_type,exam_type_id,created_at"
          )
          .eq("status", "approved")
          .order("created_at", { ascending: false }),

        supabase
          .from("question_departments")
          .select("id,name")
          .eq("is_active", true)
          .order("sort_order")
          .order("name"),

        supabase
          .from("question_classes")
          .select("id,name,department_id")
          .eq("is_active", true)
          .order("sort_order")
          .order("name"),

        supabase
          .from("question_books")
          .select("id,name,class_id")
          .eq("is_active", true)
          .order("sort_order")
          .order("name"),

        supabase
          .from("question_academic_years")
          .select("id,name,is_current")
          .eq("is_active", true)
          .order("start_year", { ascending: false }),

        supabase
          .from("question_exam_types")
          .select("id,name")
          .eq("is_active", true)
          .order("sort_order")
          .order("name"),
      ]);

      const queryError =
        questionResult.error ||
        departmentResult.error ||
        classResult.error ||
        bookResult.error ||
        yearResult.error ||
        examTypeResult.error;

      if (queryError) throw queryError;

      setQuestions((questionResult.data || []) as Question[]);
      setDepartments(departmentResult.data || []);
      setClasses(classResult.data || []);
      setBooks(bookResult.data || []);
      setYears(yearResult.data || []);
      setExamTypes(examTypeResult.data || []);
    } catch (err) {
      console.error("Question library load error:", err);
      setError("প্রশ্ন লোড করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  // A4 প্রিভিউ খোলা থাকলে Escape চাপলে বন্ধ হবে
  useEffect(() => {
    if (!selectedQuestion) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedQuestion(null);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedQuestion]);

  // বিভাগ অনুযায়ী জামাত
  const filteredClasses = useMemo(
    () =>
      selectedDepartment
        ? classes.filter(
            (item) => item.department_id === selectedDepartment
          )
        : [],
    [classes, selectedDepartment]
  );

  // জামাত অনুযায়ী কিতাব
  const filteredBooks = useMemo(
    () =>
      selectedClass
        ? books.filter(
            (item) => item.class_id === selectedClass
          )
        : [],
    [books, selectedClass]
  );

  // ফিল্টার অনুযায়ী প্রশ্ন
  const filteredQuestions = useMemo(() => {
    const term = search.trim().toLowerCase();

    return questions.filter((question) => {
      const matchesDepartment =
        !selectedDepartment ||
        question.department_id === selectedDepartment;

      const matchesClass =
        !selectedClass ||
        question.class_id === selectedClass;

      const matchesBook =
        !selectedBook ||
        question.book_id === selectedBook;

      const matchesYear =
        !selectedYear ||
        question.academic_year_id === selectedYear;

      const matchesExamType =
        !selectedExamType ||
        question.exam_type_id === selectedExamType;

      const searchableText = [
        question.title,
        question.institution,
        question.class,
        question.subject,
        question.year,
        question.exam_type,
        question.question_text,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !term || searchableText.includes(term);

      return (
        matchesDepartment &&
        matchesClass &&
        matchesBook &&
        matchesYear &&
        matchesExamType &&
        matchesSearch
      );
    });
  }, [
    questions,
    selectedDepartment,
    selectedClass,
    selectedBook,
    selectedYear,
    selectedExamType,
    search,
  ]);

  function safeHtml(html: string) {
    if (typeof window === "undefined") return "";

    return DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
    });
  }

  function getQuestionHtml(question: Question) {
    return safeHtml(question.question_text);
  }

  function resetFilters() {
    setSelectedDepartment("");
    setSelectedClass("");
    setSelectedBook("");
    setSelectedYear("");
    setSelectedExamType("");
    setSearch("");
  }

  // Word এবং PDF-এ শুধু প্রশ্নের মূল HTML থাকবে
  function getDocumentHtml(question: Question) {
    return `
      <article class="question-paper">
        <div class="question-library-content">
          ${getQuestionHtml(question)}
        </div>
      </article>
    `;
  }

  function getExportStyles() {
    return `
      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        padding: 0;
        color: #111827;
        background: #ffffff;
        font-family:
          "Noto Sans Bengali",
          "Nirmala UI",
          "SolaimanLipi",
          "Vrinda",
          Arial,
          sans-serif;
        font-size: 12pt;
        line-height: 1.8;
      }

      .paper {
        width: 100%;
        margin: 0 auto;
      }

      .question-paper {
        width: 100%;
        margin: 0;
        padding: 0;
        background: #ffffff;
      }

      .question-library-content {
        width: 100%;
        color: #111827;
        font-size: 12pt;
        line-height: 1.8;
        overflow-wrap: normal;
        word-wrap: normal;
      }

      .question-library-content p {
        margin: 6pt 0;
      }

      .question-library-content h1 {
        font-size: 20pt;
        font-weight: 700;
        margin: 14pt 0;
      }

      .question-library-content h2 {
        font-size: 16pt;
        font-weight: 700;
        margin: 12pt 0;
      }

      .question-library-content h3 {
        font-size: 14pt;
        font-weight: 700;
        margin: 10pt 0;
      }

      .question-library-content strong {
        font-weight: 700;
      }

      .question-library-content em {
        font-style: italic;
      }

      .question-library-content u {
        text-decoration: underline;
      }

      .question-library-content ul {
        list-style: disc;
        padding-left: 24pt;
      }

      .question-library-content ol {
        list-style: decimal;
        padding-left: 24pt;
      }

      .question-library-content li {
        margin: 3pt 0;
      }

      .question-library-content table {
        width: 100%;
        border-collapse: collapse;
        margin: 12pt 0;
        table-layout: auto;
      }

      .question-library-content th,
      .question-library-content td {
        border: 1px solid #777777;
        padding: 5pt;
        text-align: inherit;
        vertical-align: top;
      }

      .question-library-content th {
        font-weight: bold;
      }

      .question-library-content img {
        max-width: 100%;
        height: auto;
      }

      .question-library-content blockquote {
        border-left: 3px solid #9ca3af;
        margin: 12pt 0;
        padding-left: 12pt;
      }

      .question-library-content [dir="rtl"] {
        direction: rtl;
        text-align: right;
      }

      .question-library-content [dir="ltr"] {
        direction: ltr;
        text-align: left;
      }

      .question-library-content mark {
        background: #fef08a;
      }

      @page {
        size: A4 portrait;
        margin: 14mm;
      }

      @media print {
        html,
        body {
          width: auto;
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .paper {
          width: 100%;
          margin: 0;
        }

        .question-paper {
          page-break-after: auto;
          break-after: auto;
        }

        .question-library-content table {
          page-break-inside: auto;
          break-inside: auto;
        }

        .question-library-content tr,
        .question-library-content img {
          page-break-inside: avoid;
          break-inside: avoid;
        }

        .question-library-content h1,
        .question-library-content h2,
        .question-library-content h3 {
          page-break-after: avoid;
          break-after: avoid;
        }

        .question-library-content p {
          orphans: 2;
          widows: 2;
        }
      }
    `;
  }

  function downloadWord(question: Question) {
    const documentHtml = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="UTF-8" />
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
        <meta name="ProgId" content="Word.Document" />
        <title>Question</title>
        <style>${getExportStyles()}</style>
      </head>
      <body>
        <main class="paper">
          ${getDocumentHtml(question)}
        </main>
      </body>
      </html>
    `;

    const blob = new Blob(
      ["\ufeff", documentHtml],
      { type: "application/msword;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${safeFileName(
      question.subject || "question"
    )}_${safeFileName(question.class || "class")}.doc`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function printQuestion(question: Question) {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert(
        "প্রিন্ট উইন্ডো খোলা যায়নি। ব্রাউজারে Pop-up অনুমতি দিন।"
      );
      return;
    }

    const documentHtml = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Question</title>
        <style>${getExportStyles()}</style>
      </head>
      <body>
        <main class="paper">
          ${getDocumentHtml(question)}
        </main>

        <script>
          window.onload = function () {
            const images = Array.from(document.images);

            Promise.all(
              images.map((img) => {
                if (img.complete) return Promise.resolve();

                return new Promise((resolve) => {
                  img.onload = resolve;
                  img.onerror = resolve;
                  setTimeout(resolve, 5000);
                });
              })
            ).then(() => {
              setTimeout(() => {
                window.focus();
                window.print();
              }, 500);
            });
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(documentHtml);
    printWindow.document.close();
  }

  const inputClass =
    "w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white";

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      {loading ? (
        <div className="rounded-xl border p-10 text-center text-gray-500">
          তথ্য লোড হচ্ছে...
        </div>
      ) : lockMessage ? (
        <section className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm dark:border-amber-900 dark:bg-gray-900">
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-10 w-10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                <path d="M12 14v3" />
              </svg>
            </div>

            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              {lockMessage.lock_message_title}
            </h1>

            <div className="mt-4 w-full rounded-xl bg-amber-50 p-5 text-sm leading-8 text-gray-700 dark:bg-amber-950/40 dark:text-gray-200">
              <p className="whitespace-pre-wrap">
                {lockMessage.lock_message}
              </p>
            </div>

            <p className="mt-5 text-xs text-gray-500">
              নির্ধারিত সময় শেষে আবার চেষ্টা করুন।
            </p>

            <button
              onClick={() => void loadQuestions()}
              className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              আবার চেষ্টা করুন
            </button>
          </div>
        </section>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button
            onClick={() => void loadQuestions()}
            className="ml-3 font-semibold underline"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
                প্রশ্ন লাইব্রেরি
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                অনুমোদিত প্রশ্নগুলো এখানে পড়ুন ও খুঁজুন।
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm dark:border-blue-900 dark:bg-blue-950/40">
                <span className="text-gray-600 dark:text-gray-300">
                  অনুমোদিত প্রশ্ন:
                </span>
                <strong className="ml-1 text-blue-700 dark:text-blue-300">
                  {questions.length}
                </strong>
              </div>

              <button
                onClick={() => void loadQuestions()}
                disabled={loading}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-white dark:hover:bg-gray-800"
              >
                রিফ্রেশ
              </button>
            </div>
          </div>

          {/* নতুন প্রশ্ন তৈরির ফর্মের মতো ফিল্টার */}
          <section className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
            <h2 className="mb-4 font-semibold text-gray-800 dark:text-white">
              প্রশ্ন খুঁজুন
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  প্রতিষ্ঠানের বিভাগ
                </label>
                <select
                  value={selectedDepartment}
                  onChange={(e) => {
                    setSelectedDepartment(e.target.value);
                    setSelectedClass("");
                    setSelectedBook("");
                  }}
                  className={inputClass}
                >
                  <option value="">সব বিভাগ</option>
                  {departments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  জামাত
                </label>
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setSelectedBook("");
                  }}
                  disabled={!selectedDepartment}
                  className={inputClass}
                >
                  <option value="">সব জামাত</option>
                  {filteredClasses.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  কিতাব
                </label>
                <select
                  value={selectedBook}
                  onChange={(e) => setSelectedBook(e.target.value)}
                  disabled={!selectedClass}
                  className={inputClass}
                >
                  <option value="">সব কিতাব</option>
                  {filteredBooks.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  শিক্ষাবর্ষ
                </label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className={inputClass}
                >
                  <option value="">সব শিক্ষাবর্ষ</option>
                  {years.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {item.is_current ? " (বর্তমান)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  পরীক্ষার ধরন
                </label>
                <select
                  value={selectedExamType}
                  onChange={(e) => setSelectedExamType(e.target.value)}
                  className={inputClass}
                >
                  <option value="">সব পরীক্ষার ধরন</option>
                  {examTypes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  প্রশ্ন অনুসন্ধান
                </label>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="শিরোনাম, কিতাব বা প্রশ্ন লিখুন..."
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-gray-500">
                পাওয়া গেছে: {filteredQuestions.length}টি প্রশ্ন
              </p>

              <button
                type="button"
                onClick={resetFilters}
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                ফিল্টার মুছুন
              </button>
            </div>
          </section>

          {filteredQuestions.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-900">
              <p className="font-semibold text-gray-700 dark:text-gray-200">
                কোনো প্রশ্ন পাওয়া যায়নি।
              </p>
              <p className="mt-2 text-sm text-gray-500">
                অন্য বিভাগ, জামাত, কিতাব বা শিক্ষাবর্ষ নির্বাচন করে দেখুন।
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredQuestions.map((question, index) => (
                <article
                  key={question.id}
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-800">
                    <h2 className="font-semibold text-gray-800 dark:text-white">
                      {question.title?.trim()
                        ? question.title
                        : `প্রশ্ন #${index + 1}`}
                    </h2>

                    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                      অনুমোদিত
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 px-4 pt-4 text-sm text-gray-500">
                    <span>
                      বিভাগ: {question.institution || "নাই"}
                    </span>
                    <span>
                      জামাত: {question.class || "নাই"}
                    </span>
                    <span>
                      কিতাব: {question.subject || "নাই"}
                    </span>
                    <span>
                      শিক্ষাবর্ষ: {question.year || "নাই"}
                    </span>
                    <span>
                      পরীক্ষা: {question.exam_type || "নাই"}
                    </span>
                  </div>

                  <div
                    className="question-library-content overflow-x-auto px-4 py-5 text-sm leading-8 text-gray-900 dark:text-gray-100"
                    dangerouslySetInnerHTML={{
                      __html: getQuestionHtml(question),
                    }}
                  />

                  {question.created_at && (
                    <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-400 dark:border-gray-800">
                      প্রকাশের তারিখ:{" "}
                      {new Date(
                        question.created_at
                      ).toLocaleDateString("bn-BD")}
                    </div>
                  )}

                  {isAdmin && (
                    <div className="flex flex-wrap gap-2 border-t border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800">
                      <button
                        type="button"
                        onClick={() => setSelectedQuestion(question)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      >
                        আসল ফরম্যাটে দেখুন
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadWord(question)}
                        className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Word ডাউনলোড
                      </button>

                      <button
                        type="button"
                        onClick={() => printQuestion(question)}
                        className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        PDF / প্রিন্ট
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* A4 মূল ফরম্যাট প্রিভিউ */}
      {selectedQuestion && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-2 sm:p-5"
          onClick={() => setSelectedQuestion(null)}
        >
          <section
            className="my-2 flex w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-white p-3 sm:p-4">
              <div>
                <h2 className="font-bold text-gray-900">
                  প্রশ্নের মূল ফরম্যাট
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  A4 পৃষ্ঠা — মোবাইলে ডানে-বামে টেনে দেখুন।
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedQuestion(null)}
                className="rounded-lg border px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
              >
                বন্ধ করুন
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-gray-300 p-2 sm:p-5">
              <div className="mx-auto w-[210mm] min-w-[210mm]">
                <div className="a4-preview-paper relative w-[210mm] bg-white shadow-xl">
                  <div
                    className="a4-preview-content relative z-10 min-h-[297mm] w-[210mm] p-[14mm]"
                    dangerouslySetInnerHTML={{
                      __html: getQuestionHtml(selectedQuestion),
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t bg-white p-3 sm:p-4">
              <button
                type="button"
                onClick={() => downloadWord(selectedQuestion)}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Word ডাউনলোড
              </button>

              <button
                type="button"
                onClick={() => printQuestion(selectedQuestion)}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                PDF / প্রিন্ট
              </button>
            </div>
          </section>
        </div>
      )}

      <style jsx global>{`
        .question-library-content {
          overflow-wrap: anywhere;
          word-wrap: break-word;
        }

        .question-library-content p {
          margin: 0.5rem 0;
        }

        .question-library-content h1 {
          font-size: 1.5rem;
          font-weight: 700;
          margin: 1rem 0;
        }

        .question-library-content h2 {
          font-size: 1.25rem;
          font-weight: 700;
          margin: 0.75rem 0;
        }

        .question-library-content h3 {
          font-size: 1.1rem;
          font-weight: 700;
          margin: 0.65rem 0;
        }

        .question-library-content strong {
          font-weight: 700;
        }

        .question-library-content em {
          font-style: italic;
        }

        .question-library-content u {
          text-decoration: underline;
        }

        .question-library-content ul {
          list-style: disc;
          padding-left: 1.5rem;
        }

        .question-library-content ol {
          list-style: decimal;
          padding-left: 1.5rem;
        }

        .question-library-content table {
          width: 100%;
          border-collapse: collapse;
          margin: 1rem 0;
        }

        .question-library-content th,
        .question-library-content td {
          border: 1px solid #9ca3af;
          padding: 0.5rem;
          text-align: inherit;
          vertical-align: top;
        }

        .question-library-content img {
          max-width: 100%;
          height: auto;
        }

        .question-library-content blockquote {
          border-left: 3px solid #9ca3af;
          margin: 1rem 0;
          padding-left: 1rem;
        }

        .question-library-content [dir="rtl"] {
          direction: rtl;
          text-align: right;
        }

        .question-library-content [dir="ltr"] {
          direction: ltr;
        }

        .question-library-content mark {
          background: #fef08a;
        }

        .a4-preview-paper {
          background-color: #ffffff;
          background-image: repeating-linear-gradient(
            to bottom,
            #ffffff 0mm,
            #ffffff 296mm,
            #9ca3af 296mm,
            #9ca3af 297mm,
            #e5e7eb 297mm,
            #e5e7eb 300mm
          );
          background-repeat: repeat-y;
        }

        .a4-preview-content {
          color: #111827;
          font-family:
            "Noto Sans Bengali",
            "Nirmala UI",
            "SolaimanLipi",
            "Vrinda",
            Arial,
            sans-serif;
          font-size: 12pt;
          line-height: 1.8;
          overflow-wrap: normal;
          word-wrap: normal;
        }

        .a4-preview-content p {
          margin: 6pt 0;
        }

        .a4-preview-content h1 {
          font-size: 20pt;
          font-weight: 700;
          margin: 14pt 0;
        }

        .a4-preview-content h2 {
          font-size: 16pt;
          font-weight: 700;
          margin: 12pt 0;
        }

        .a4-preview-content h3 {
          font-size: 14pt;
          font-weight: 700;
          margin: 10pt 0;
        }

        .a4-preview-content table {
          width: 100%;
          border-collapse: collapse;
          margin: 12pt 0;
          table-layout: auto;
        }

        .a4-preview-content th,
        .a4-preview-content td {
          border: 1px solid #777777;
          padding: 5pt;
          text-align: inherit;
          vertical-align: top;
        }

        .a4-preview-content img {
          max-width: 100%;
          height: auto;
        }

        .a4-preview-content [dir="rtl"] {
          direction: rtl;
          text-align: right;
        }

        .a4-preview-content [dir="ltr"] {
          direction: ltr;
          text-align: left;
        }
      `}</style>
    </main>
  );
}
