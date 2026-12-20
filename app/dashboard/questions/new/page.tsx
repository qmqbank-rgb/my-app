
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import QuestionEditor from "@/components/QuestionEditor";

interface UserProfile {
  role: string;
  status: string | null;
}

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

interface QuestionDraft {
  departmentId: string;
  classId: string;
  bookId: string;
  yearId: string;
  examTypeId: string;
  title: string;
  questionHtml: string;
  updatedAt: string;
}

export default function NewQuestionPage() {
  const router = useRouter();

  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");
  const [bookId, setBookId] = useState("");
  const [yearId, setYearId] = useState("");
  const [examTypeId, setExamTypeId] = useState("");
  const [title, setTitle] = useState("");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [examTypes, setExamTypes] = useState<ExamType[]>([]);

  const [questionHtml, setQuestionHtml] = useState("");
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [accessChecked, setAccessChecked] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);

  const [draftOwnerId, setDraftOwnerId] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [draftStatus, setDraftStatus] = useState(
    "খসড়া এখনো সংরক্ষিত হয়নি"
  );

  const draftKey = draftOwnerId
    ? `qmqbank-question-draft-${draftOwnerId}`
    : "";

  // ব্যবহারকারীর প্রশ্ন জমা দেওয়ার অনুমতি যাচাই
  const verifyQuestionAccess = useCallback(
    async (): Promise<UserProfile> => {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        throw new Error("প্রথমে লগইন করুন।");
      }

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("role, status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        throw new Error("আপনার অ্যাকাউন্টের তথ্য পাওয়া যায়নি।");
      }

      const role = String(profile.role || "").toLowerCase();
      const status = String(profile.status || "").toLowerCase();

      if (role === "teacher") {
        if (status !== "approved" && status !== "active") {
          throw new Error(
            "আপনার শিক্ষক অ্যাকাউন্ট এখনো Admin কর্তৃক অনুমোদিত হয়নি।"
          );
        }
      } else if (role === "admin" || role === "super_admin") {
        if (status !== "active") {
          throw new Error("আপনার Admin অ্যাকাউন্ট Active নেই।");
        }
      } else {
        throw new Error(
          "শুধু অনুমোদিত শিক্ষক বা Admin প্রশ্ন জমা দিতে পারবেন।"
        );
      }

      return {
        role,
        status: profile.status,
      };
    },
    [router]
  );

  // অনুমতি যাচাই এবং ব্যবহারকারীর খসড়া পুনরুদ্ধার
  useEffect(() => {
    let mounted = true;

    const checkAccess = async () => {
      try {
        await verifyQuestionAccess();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!mounted || !user) return;

        setDraftOwnerId(user.id);

        const savedDraft = localStorage.getItem(
          `qmqbank-question-draft-${user.id}`
        );

        if (savedDraft) {
          try {
            const draft = JSON.parse(savedDraft) as QuestionDraft;

            setDepartmentId(draft.departmentId || "");
            setClassId(draft.classId || "");
            setBookId(draft.bookId || "");
            setYearId(draft.yearId || "");
            setExamTypeId(draft.examTypeId || "");
            setTitle(draft.title || "");
            setQuestionHtml(draft.questionHtml || "");

            setDraftStatus("আগের খসড়া পুনরুদ্ধার করা হয়েছে");
          } catch {
            localStorage.removeItem(
              `qmqbank-question-draft-${user.id}`
            );
          }
        }

        setHasAccess(true);
        setAccessChecked(true);
        setDraftReady(true);
      } catch (error) {
        if (!mounted) return;

        const errorMessage =
          error instanceof Error
            ? error.message
            : "আপনার অনুমতি যাচাই করা যায়নি।";

        setMessage(errorMessage);
        setHasAccess(false);
        setAccessChecked(true);

        if (
          errorMessage.includes("অনুমোদিত") ||
          errorMessage.includes("শুধু") ||
          errorMessage.includes("Active")
        ) {
          router.replace("/dashboard");
        }
      }
    };

    void checkAccess();

    return () => {
      mounted = false;
    };
  }, [router, verifyQuestionAccess]);

  // বিভাগ, শিক্ষাবর্ষ এবং পরীক্ষার ধরন লোড
  useEffect(() => {
    if (!accessChecked || !hasAccess) return;

    let mounted = true;

    const loadOptions = async () => {
      setOptionsLoading(true);
      setMessage("");

      const [
        departmentResult,
        yearResult,
        examTypeResult,
      ] = await Promise.all([
        supabase
          .from("question_departments")
          .select("id,name")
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

      if (!mounted) return;

      const loadError =
        departmentResult.error ||
        yearResult.error ||
        examTypeResult.error;

      if (loadError) {
        setMessage(loadError.message);
        setOptionsLoading(false);
        return;
      }

      const departmentData = departmentResult.data || [];
      const yearData = yearResult.data || [];
      const examTypeData = examTypeResult.data || [];

      setDepartments(departmentData);
      setYears(yearData);
      setExamTypes(examTypeData);

      const currentYear = yearData.find(
        (item) => item.is_current
      );

      if (currentYear) {
        setYearId((previous) => previous || currentYear.id);
      } else if (yearData.length > 0) {
        setYearId((previous) => previous || yearData[0].id);
      }

      if (departmentData.length === 0) {
        setMessage(
          "প্রথমে Admin-এর কাছ থেকে প্রতিষ্ঠানের বিভাগ যোগ করান।"
        );
      } else if (yearData.length === 0) {
        setMessage(
          "প্রথমে Admin-এর কাছ থেকে শিক্ষাবর্ষ তৈরি করান।"
        );
      } else if (examTypeData.length === 0) {
        setMessage(
          "প্রথমে Admin-এর কাছ থেকে পরীক্ষার ধরন যোগ করান।"
        );
      }

      setOptionsLoading(false);
    };

    void loadOptions();

    return () => {
      mounted = false;
    };
  }, [accessChecked, hasAccess]);

  // বিভাগ নির্বাচন করলে জামাত লোড
  useEffect(() => {
    if (!departmentId) {
      setClasses([]);
      setClassId("");
      setBooks([]);
      setBookId("");
      return;
    }

    let mounted = true;

    const loadClasses = async () => {
      const { data, error } = await supabase
        .from("question_classes")
        .select("id,name,department_id")
        .eq("department_id", departmentId)
        .eq("is_active", true)
        .order("sort_order")
        .order("name");

      if (!mounted) return;

      if (error) {
        setMessage(error.message);
        return;
      }

      setClasses(data || []);
    };

    void loadClasses();

    return () => {
      mounted = false;
    };
  }, [departmentId]);

  // জামাত নির্বাচন করলে কিতাব লোড
  useEffect(() => {
    if (!classId) {
      setBooks([]);
      setBookId("");
      return;
    }

    let mounted = true;

    const loadBooks = async () => {
      const { data, error } = await supabase
        .from("question_books")
        .select("id,name,class_id")
        .eq("class_id", classId)
        .eq("is_active", true)
        .order("sort_order")
        .order("name");

      if (!mounted) return;

      if (error) {
        setMessage(error.message);
        return;
      }

      setBooks(data || []);
    };

    void loadBooks();

    return () => {
      mounted = false;
    };
  }, [classId]);

  // স্বয়ংক্রিয় খসড়া সংরক্ষণ
  useEffect(() => {
    if (!draftReady || !draftKey || loading) return;

    const plainDraftText = questionHtml
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&#160;/g, " ")
      .trim();

    const hasContent =
      Boolean(title.trim()) ||
      Boolean(plainDraftText) ||
      Boolean(departmentId) ||
      Boolean(classId) ||
      Boolean(bookId) ||
      Boolean(yearId) ||
      Boolean(examTypeId);

    if (!hasContent) return;

    setDraftStatus("খসড়া সংরক্ষণ হচ্ছে...");

    const timeout = window.setTimeout(() => {
      const draft: QuestionDraft = {
        departmentId,
        classId,
        bookId,
        yearId,
        examTypeId,
        title,
        questionHtml,
        updatedAt: new Date().toISOString(),
      };

      try {
        localStorage.setItem(draftKey, JSON.stringify(draft));

        setDraftStatus(
          `খসড়া সংরক্ষিত হয়েছে — ${new Date().toLocaleTimeString("bn-BD")}`
        );
      } catch {
        setDraftStatus(
          "খসড়া সংরক্ষণ করা যায়নি। ব্রাউজারের Storage পূর্ণ হতে পারে।"
        );
      }
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [
    draftReady,
    draftKey,
    loading,
    departmentId,
    classId,
    bookId,
    yearId,
    examTypeId,
    title,
    questionHtml,
  ]);

  // খসড়া মুছুন
  const handleClearDraft = () => {
    const confirmed = window.confirm(
      "আপনার লেখা ও নির্বাচিত সব তথ্য মুছে ফেলতে চান? এই কাজটি আর ফিরিয়ে আনা যাবে না।"
    );

    if (!confirmed) return;

    if (draftKey) {
      localStorage.removeItem(draftKey);
    }

    setDepartmentId("");
    setClassId("");
    setBookId("");
    setYearId("");
    setExamTypeId("");
    setTitle("");
    setQuestionHtml("");
    setMessage("");
    setDraftStatus("খসড়া মুছে ফেলা হয়েছে");
  };

  // প্রশ্ন জমা
  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setMessage("");

    if (!departmentId) {
      setMessage("প্রতিষ্ঠানের বিভাগ নির্বাচন করুন।");
      return;
    }

    if (!classId) {
      setMessage("জামাত নির্বাচন করুন।");
      return;
    }

    if (!bookId) {
      setMessage("কিতাব নির্বাচন করুন।");
      return;
    }

    if (!yearId) {
      setMessage("শিক্ষাবর্ষ নির্বাচন করুন।");
      return;
    }

    if (!examTypeId) {
      setMessage("পরীক্ষার ধরন নির্বাচন করুন।");
      return;
    }

    const selectedDepartment = departments.find(
      (item) => item.id === departmentId
    );

    const selectedClass = classes.find(
      (item) => item.id === classId
    );

    const selectedBook = books.find(
      (item) => item.id === bookId
    );

    const selectedYear = years.find(
      (item) => item.id === yearId
    );

    const selectedExamType = examTypes.find(
      (item) => item.id === examTypeId
    );

    if (
      !selectedDepartment ||
      !selectedClass ||
      !selectedBook ||
      !selectedYear ||
      !selectedExamType
    ) {
      setMessage(
        "নির্বাচিত তথ্য পাওয়া যায়নি। আবার নির্বাচন করুন।"
      );
      return;
    }

    const plainText = questionHtml
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&#160;/g, " ")
      .trim();

    if (!plainText) {
      setMessage("প্রশ্নের লেখা লিখুন।");
      return;
    }

    setLoading(true);

    try {
      await verifyQuestionAccess();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        throw new Error("আপনার লগইন সেশন পাওয়া যায়নি।");
      }

      const { error: insertError } = await supabase
        .from("questions")
        .insert({
          title: title.trim() || null,

          institution: selectedDepartment.name,
          department_id: selectedDepartment.id,

          class: selectedClass.name,
          class_id: selectedClass.id,

          subject: selectedBook.name,
          book_id: selectedBook.id,

          year: selectedYear.name,
          academic_year_id: selectedYear.id,

          exam_type: selectedExamType.name,
          exam_type_id: selectedExamType.id,

          question_text: questionHtml,
          status: "pending",
          created_by: user.id,
        });

      if (insertError) {
        throw insertError;
      }

      // সফল জমার পরই খসড়া মুছে যাবে
      localStorage.removeItem(
        `qmqbank-question-draft-${user.id}`
      );

      setDraftStatus(
        "প্রশ্ন জমা হয়েছে; খসড়া মুছে ফেলা হয়েছে।"
      );

      setMessage(
        "প্রশ্ন সফলভাবে জমা হয়েছে। Admin অনুমোদনের অপেক্ষায় আছে।"
      );

      setDepartmentId("");
      setClassId("");
      setBookId("");
      setYearId("");
      setExamTypeId("");
      setTitle("");
      setQuestionHtml("");

      window.setTimeout(() => {
        router.push("/dashboard/questions");
      }, 1800);
    } catch (error) {
      console.error("Question save error:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "প্রশ্ন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"
      );
    } finally {
      setLoading(false);
    }
  };

  if (!accessChecked) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          অনুমতি যাচাই হচ্ছে...
        </p>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-5 text-center dark:border-yellow-900 dark:bg-yellow-950">
          <h2 className="font-semibold text-yellow-800 dark:text-yellow-200">
            অ্যাকাউন্ট অনুমোদনের অপেক্ষায়
          </h2>

          <p className="mt-2 text-sm text-yellow-700 dark:text-yellow-300">
            {message ||
              "আপনার অ্যাকাউন্টে প্রশ্ন জমা দেওয়ার অনুমতি নেই।"}
          </p>
        </div>
      </div>
    );
  }

  const inputClass =
    "w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

  return (
    <div className="mx-auto max-w-[1600px] p-4 sm:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
          নতুন প্রশ্ন তৈরি করুন
        </h1>

        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          প্রয়োজনীয় তথ্য নির্বাচন করে প্রশ্ন Admin-এর অনুমোদনের জন্য জমা দিন।
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ছয়টি তথ্যের বক্স */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          <div>
            <label className="mb-2 block text-sm font-medium">
              প্রতিষ্ঠানের বিভাগ *
            </label>

            <select
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setClassId("");
                setBookId("");
              }}
              required
              disabled={loading || optionsLoading}
              className={inputClass}
            >
              <option value="">বিভাগ নির্বাচন করুন</option>

              {departments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              জামাত *
            </label>

            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setBookId("");
              }}
              required
              disabled={!departmentId || loading}
              className={inputClass}
            >
              <option value="">জামাত নির্বাচন করুন</option>

              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              কিতাব *
            </label>

            <select
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              required
              disabled={!classId || loading}
              className={inputClass}
            >
              <option value="">কিতাব নির্বাচন করুন</option>

              {books.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              শিক্ষাবর্ষ *
            </label>

            <select
              value={yearId}
              onChange={(e) => setYearId(e.target.value)}
              required
              disabled={loading || optionsLoading}
              className={inputClass}
            >
              <option value="">শিক্ষাবর্ষ নির্বাচন করুন</option>

              {years.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.is_current ? " (বর্তমান)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              পরীক্ষার ধরন *
            </label>

            <select
              value={examTypeId}
              onChange={(e) => setExamTypeId(e.target.value)}
              required
              disabled={loading || optionsLoading}
              className={inputClass}
            >
              <option value="">পরীক্ষার ধরন নির্বাচন করুন</option>

              {examTypes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              প্রশ্নের শিরোনাম
              <span className="ml-1 text-xs font-normal text-gray-500">
                (ঐচ্ছিক)
              </span>
            </label>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              disabled={loading}
              placeholder="যেমন: আরবি প্রথম পত্র"
              className={inputClass}
            />
          </div>
        </div>

        {optionsLoading && (
          <p className="text-sm text-gray-500">
            বিভাগ, শিক্ষাবর্ষ ও পরীক্ষার ধরন লোড হচ্ছে...
          </p>
        )}

        {/* খসড়ার অবস্থা ও মুছুন বাটন */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900">
          <p className="text-xs text-gray-600 dark:text-gray-300">
            {draftStatus}
          </p>

          <button
            type="button"
            onClick={handleClearDraft}
            disabled={loading}
            className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:bg-gray-950 dark:text-red-400"
          >
            খসড়া মুছুন
          </button>
        </div>

        {/* প্রশ্নের বিবরণ */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            প্রশ্নের বিবরণ *
          </label>

          {draftReady && (
            <QuestionEditor
              content={questionHtml}
              editable={!loading}
              onChange={(html) => setQuestionHtml(html)}
            />
          )}
        </div>

        {message && (
          <div
            role="status"
            className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200"
          >
            {message}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
          <p className="text-xs text-gray-500">
            (*) চিহ্নিত তথ্য বাধ্যতামূলক। প্রশ্নের শিরোনাম ঐচ্ছিক।
          </p>

          <button
            type="submit"
            disabled={loading || optionsLoading || !draftReady}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "জমা হচ্ছে..." : "প্রশ্ন জমা দিন"}
          </button>
        </div>
      </form>
    </div>
  );
}
