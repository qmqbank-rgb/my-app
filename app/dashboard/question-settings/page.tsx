
"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabaseClient";

type Kind = "departments" | "classes" | "books" | "years";

interface MasterItem {
  id: string;
  name: string;
  is_active: boolean;
  sort_order?: number;
  department_id?: string;
  class_id?: string;
  start_year?: number | null;
  end_year?: number | null;
  is_current?: boolean;
}

const configs: Record<Kind, { title: string; table: string }> = {
  departments: {
    title: "প্রতিষ্ঠানের বিভাগ",
    table: "question_departments",
  },
  classes: {
    title: "জামাত",
    table: "question_classes",
  },
  books: {
    title: "কিতাব / বিষয়",
    table: "question_books",
  },
  years: {
    title: "শিক্ষাবর্ষ",
    table: "question_academic_years",
  },
};

export default function QuestionSettingsPage() {
  const [activeTab, setActiveTab] = useState<Kind>("departments");

  const [departments, setDepartments] = useState<MasterItem[]>([]);
  const [classes, setClasses] = useState<MasterItem[]>([]);
  const [books, setBooks] = useState<MasterItem[]>([]);
  const [years, setYears] = useState<MasterItem[]>([]);

  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [startYear, setStartYear] = useState("2026");
  const [endYear, setEndYear] = useState("2027");
  const [isCurrent, setIsCurrent] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      const [
        departmentResult,
        classResult,
        bookResult,
        yearResult,
      ] = await Promise.all([
        supabase
          .from("question_departments")
          .select("*")
          .order("sort_order")
          .order("name"),

        supabase
          .from("question_classes")
          .select("*")
          .order("sort_order")
          .order("name"),

        supabase
          .from("question_books")
          .select("*")
          .order("sort_order")
          .order("name"),

        supabase
          .from("question_academic_years")
          .select("*")
          .order("start_year", { ascending: false })
          .order("name"),
      ]);

      const resultError =
        departmentResult.error ||
        classResult.error ||
        bookResult.error ||
        yearResult.error;

      if (resultError) {
        setErrorMessage(resultError.message);
        return;
      }

      setDepartments(departmentResult.data || []);
      setClasses(classResult.data || []);
      setBooks(bookResult.data || []);
      setYears(yearResult.data || []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "তথ্য লোড করা যায়নি।"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const currentItems =
    activeTab === "departments"
      ? departments
      : activeTab === "classes"
        ? classes
        : activeTab === "books"
          ? books
          : years;

  const resetForm = () => {
    setName("");
    setParentId("");
    setStartYear("2026");
    setEndYear("2027");
    setIsCurrent(false);
    setEditingId(null);
    setMessage("");
    setErrorMessage("");
  };

  const handleEdit = (item: MasterItem) => {
    setEditingId(item.id);
    setName(item.name);

    setParentId(
      activeTab === "classes"
        ? item.department_id || ""
        : activeTab === "books"
          ? item.class_id || ""
          : ""
    );

    setStartYear(String(item.start_year ?? 2026));
    setEndYear(String(item.end_year ?? 2027));
    setIsCurrent(Boolean(item.is_current));

    setMessage("");
    setErrorMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setMessage("");
    setErrorMessage("");

    const cleanName =
      activeTab === "years"
        ? `${startYear}-${endYear}`
        : name.trim();

    if (!cleanName) {
      setErrorMessage("নাম লিখুন।");
      return;
    }

    if (activeTab === "classes" && !parentId) {
      setErrorMessage("প্রতিষ্ঠানের বিভাগ নির্বাচন করুন।");
      return;
    }

    if (activeTab === "books" && !parentId) {
      setErrorMessage("জামাত নির্বাচন করুন।");
      return;
    }

    let start: number | null = null;
    let end: number | null = null;

    if (activeTab === "years") {
      start = Number(startYear);
      end = Number(endYear);

      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1900 ||
        end < start ||
        end > 2200
      ) {
        setErrorMessage(
          "সঠিক শিক্ষাবর্ষের শুরু ও শেষ সাল লিখুন।"
        );
        return;
      }
    }

    setSaving(true);

    try {
      const payload: Record<string, unknown> = {
        name: cleanName,
      };

      if (activeTab === "classes") {
        payload.department_id = parentId;
      }

      if (activeTab === "books") {
        payload.class_id = parentId;
      }

      if (activeTab === "years") {
        payload.start_year = start;
        payload.end_year = end;
        payload.is_current = isCurrent;
        payload.is_active = true;
      }

      if (activeTab === "years" && isCurrent) {
        const { error: resetError } = await supabase
          .from("question_academic_years")
          .update({ is_current: false })
          .eq("is_current", true);

        if (resetError) throw resetError;
      }

      const table = configs[activeTab].table;

      if (editingId) {
        const { error } = await supabase
          .from(table)
          .update(payload)
          .eq("id", editingId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from(table)
          .insert(payload);

        if (error) throw error;
      }

      const successMessage = editingId
        ? "তথ্য সফলভাবে সম্পাদনা হয়েছে।"
        : "নতুন তথ্য সফলভাবে যোগ হয়েছে।";

      resetForm();
      await loadData();
      setMessage(successMessage);
    } catch (error) {
      const messageText =
        error instanceof Error
          ? error.message
          : "তথ্য সংরক্ষণ করা যায়নি।";

      setErrorMessage(
        messageText.toLowerCase().includes("duplicate")
          ? "এই নামটি আগে থেকেই রয়েছে।"
          : messageText
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: MasterItem) => {
    setErrorMessage("");
    setMessage("");

    const { error } = await supabase
      .from(configs[activeTab].table)
      .update({ is_active: !item.is_active })
      .eq("id", item.id);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setMessage(
      item.is_active
        ? "তালিকাটি নিষ্ক্রিয় করা হয়েছে।"
        : "তালিকাটি সক্রিয় করা হয়েছে।"
    );

    await loadData();
  };

  const handleDelete = async (item: MasterItem) => {
    if (
      !window.confirm(
        `"${item.name}" মুছে ফেলতে চান? সংশ্লিষ্ট প্রশ্ন বা অধীনস্থ তথ্য থাকলে এটি নিষ্ক্রিয় করা হবে।`
      )
    ) {
      return;
    }

    setErrorMessage("");
    setMessage("");

    try {
      let dependencyCount = 0;

      if (activeTab === "departments") {
        const [classResult, questionResult] =
          await Promise.all([
            supabase
              .from("question_classes")
              .select("id", { count: "exact", head: true })
              .eq("department_id", item.id),

            supabase
              .from("questions")
              .select("id", { count: "exact", head: true })
              .eq("department_id", item.id),
          ]);

        if (classResult.error) throw classResult.error;
        if (questionResult.error) throw questionResult.error;

        dependencyCount =
          (classResult.count || 0) +
          (questionResult.count || 0);
      }

      if (activeTab === "classes") {
        const [bookResult, questionResult] =
          await Promise.all([
            supabase
              .from("question_books")
              .select("id", { count: "exact", head: true })
              .eq("class_id", item.id),

            supabase
              .from("questions")
              .select("id", { count: "exact", head: true })
              .eq("class_id", item.id),
          ]);

        if (bookResult.error) throw bookResult.error;
        if (questionResult.error) throw questionResult.error;

        dependencyCount =
          (bookResult.count || 0) +
          (questionResult.count || 0);
      }

      if (activeTab === "books") {
        const { count, error } = await supabase
          .from("questions")
          .select("id", { count: "exact", head: true })
          .eq("book_id", item.id);

        if (error) throw error;

        dependencyCount = count || 0;
      }

      if (activeTab === "years") {
        const { count, error } = await supabase
          .from("questions")
          .select("id", { count: "exact", head: true })
          .eq("academic_year_id", item.id);

        if (error) throw error;

        dependencyCount = count || 0;
      }

      if (dependencyCount > 0) {
        const { error } = await supabase
          .from(configs[activeTab].table)
          .update({ is_active: false })
          .eq("id", item.id);

        if (error) throw error;

        setMessage(
          "এই তথ্যের সঙ্গে পুরোনো তথ্য বা প্রশ্ন যুক্ত আছে। তাই মুছে না দিয়ে নিষ্ক্রিয় করা হয়েছে।"
        );
      } else {
        const { error } = await supabase
          .from(configs[activeTab].table)
          .delete()
          .eq("id", item.id);

        if (error) throw error;

        setMessage("তথ্য মুছে ফেলা হয়েছে।");
      }

      if (editingId === item.id) {
        resetForm();
      }

      await loadData();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "তথ্য মুছে ফেলা যায়নি।"
      );
    }
  };

  const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

  const tabs: { id: Kind; label: string }[] = [
    { id: "departments", label: "বিভাগ" },
    { id: "classes", label: "জামাত" },
    { id: "books", label: "কিতাব / বিষয়" },
    { id: "years", label: "শিক্ষাবর্ষ" },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
          প্রশ্ন ব্যাংক সেটিংস
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          বিভাগ, জামাত, কিতাব এবং শিক্ষাবর্ষের তালিকা পরিচালনা করুন।
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3 dark:border-gray-700">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              resetForm();
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              activeTab === tab.id
                ? "bg-green-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800"
      >
        <h2 className="font-semibold text-gray-800 dark:text-white">
          {editingId
            ? "তথ্য সম্পাদনা"
            : `${configs[activeTab].title} যোগ করুন`}
        </h2>

        {activeTab === "classes" && (
          <div>
            <label className="mb-2 block text-sm font-medium">
              প্রতিষ্ঠানের বিভাগ *
            </label>

            <select
              value={parentId}
              onChange={(event) =>
                setParentId(event.target.value)
              }
              required
              className={inputClass}
            >
              <option value="">বিভাগ নির্বাচন করুন</option>

              {departments
                .filter((item) => item.is_active)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </div>
        )}

        {activeTab === "books" && (
          <div>
            <label className="mb-2 block text-sm font-medium">
              জামাত *
            </label>

            <select
              value={parentId}
              onChange={(event) =>
                setParentId(event.target.value)
              }
              required
              className={inputClass}
            >
              <option value="">জামাত নির্বাচন করুন</option>

              {classes
                .filter((item) => item.is_active)
                .map((item) => {
                  const department = departments.find(
                    (departmentItem) =>
                      departmentItem.id === item.department_id
                  );

                  return (
                    <option key={item.id} value={item.id}>
                      {department?.name
                        ? `${department.name} — ${item.name}`
                        : item.name}
                    </option>
                  );
                })}
            </select>
          </div>
        )}

        {activeTab === "years" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium">
                শিক্ষাবর্ষের শুরু *
              </label>

              <input
                type="number"
                min="1900"
                max="2200"
                value={startYear}
                onChange={(event) => {
                  setStartYear(event.target.value);
                  setName(
                    `${event.target.value}-${endYear}`
                  );
                }}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                শিক্ষাবর্ষের শেষ *
              </label>

              <input
                type="number"
                min="1900"
                max="2200"
                value={endYear}
                onChange={(event) => {
                  setEndYear(event.target.value);
                  setName(
                    `${startYear}-${event.target.value}`
                  );
                }}
                className={inputClass}
                required
              />
            </div>

            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={isCurrent}
                onChange={(event) =>
                  setIsCurrent(event.target.checked)
                }
              />
              এটিকে বর্তমান শিক্ষাবর্ষ হিসেবে নির্ধারণ করুন
            </label>
          </div>
        ) : (
          <div>
            <label className="mb-2 block text-sm font-medium">
              {activeTab === "departments"
                ? "বিভাগের নাম *"
                : activeTab === "classes"
                  ? "জামাতের নাম *"
                  : "কিতাব / বিষয়ের নাম *"}
            </label>

            <input
              type="text"
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              placeholder="নাম লিখুন"
              className={inputClass}
              required
            />
          </div>
        )}

        {errorMessage && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
            {errorMessage}
          </p>
        )}

        {message && (
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-200">
            {message}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving
              ? "সংরক্ষণ হচ্ছে..."
              : editingId
                ? "পরিবর্তন সংরক্ষণ"
                : "যোগ করুন"}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm dark:border-gray-600"
            >
              বাতিল
            </button>
          )}
        </div>
      </form>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
        <div className="flex items-center justify-between border-b border-gray-200 p-4 dark:border-gray-700">
          <h2 className="font-semibold text-gray-800 dark:text-white">
            {configs[activeTab].title} তালিকা
          </h2>

          <span className="text-xs text-gray-500">
            মোট: {currentItems.length}
          </span>
        </div>

        {loading ? (
          <p className="p-6 text-center text-sm text-gray-500">
            তালিকা লোড হচ্ছে...
          </p>
        ) : currentItems.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">
            এখনো কোনো তথ্য যোগ করা হয়নি।
          </p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {currentItems.map((item) => {
              const parent =
                activeTab === "classes"
                  ? departments.find(
                      (department) =>
                        department.id === item.department_id
                    )?.name
                  : activeTab === "books"
                    ? classes.find(
                        (classItem) =>
                          classItem.id === item.class_id
                      )?.name
                    : null;

              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-gray-800 dark:text-white">
                      {item.name}
                    </p>

                    {parent && (
                      <p className="mt-1 text-xs text-gray-500">
                        {parent}
                      </p>
                    )}

                    {activeTab === "years" &&
                      item.is_current && (
                        <span className="mt-1 inline-block rounded bg-blue-100 px-2 py-1 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-200">
                          বর্তমান শিক্ষাবর্ষ
                        </span>
                      )}

                    <p
                      className={`mt-1 text-xs ${
                        item.is_active
                          ? "text-green-600"
                          : "text-red-500"
                      }`}
                    >
                      {item.is_active
                        ? "সক্রিয়"
                        : "নিষ্ক্রিয়"}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="rounded-md border border-blue-200 px-3 py-1.5 text-xs text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300"
                    >
                      সম্পাদনা
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggle(item)}
                      className="rounded-md border border-gray-300 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200"
                    >
                      {item.is_active
                        ? "নিষ্ক্রিয়"
                        : "সক্রিয়"}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="rounded-md border border-red-200 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                    >
                      মুছুন
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
