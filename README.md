# Madrasah Question Bank

**An Online Madrasah Question Bank Management System**

একটি আধুনিক অনলাইন প্রশ্ন ব্যাংক প্ল্যাটফর্ম, যেখানে মাদ্রাসাভিত্তিক বিভিন্ন শ্রেণি, জামাত ও বিষয় অনুযায়ী প্রশ্ন সংরক্ষণ, সাজানো এবং সহজে ব্যবস্থাপনা করা যায়।

## প্রধান বৈশিষ্ট্য

- মাদ্রাসাভিত্তিক প্রশ্ন ব্যাংক তৈরি ও ব্যবস্থাপনা।
- বিভিন্ন শ্রেণি ও জামাত অনুযায়ী প্রশ্ন সাজানো।
- বিষয় ও কিতাব অনুযায়ী প্রশ্ন সংরক্ষণ।
- সহজে প্রশ্ন খোঁজা ও অ্যাক্সেস করা।
- অনলাইন থেকে যেকোনো স্থান থেকে ব্যবহার।
- মোবাইল ও কম্পিউটার উপযোগী ইন্টারফেস।
- ## User Roles & Permissions

এই সিস্টেমে তিন ধরনের ব্যবহারকারী রয়েছে:

### 1. Admin (অ্যাডমিন)

- মাদ্রাসার সামগ্রিক ব্যবস্থাপনা।
- শিক্ষক ও শিক্ষার্থী অ্যাকাউন্ট পরিচালনা।
- শ্রেণি, জামাত ও বিষয় ব্যবস্থাপনা।
- প্রশ্ন ব্যাংকের পূর্ণ নিয়ন্ত্রণ।
- ব্যবহারকারীদের Role ও Permission নিয়ন্ত্রণ।

### 2. Teacher (শিক্ষক)

- প্রশ্ন তৈরি ও সংরক্ষণ।
- বিষয় ও শ্রেণি অনুযায়ী প্রশ্ন সাজানো।
- নিজের প্রশ্ন ব্যবস্থাপনা।
- প্রশ্ন ব্যাংক থেকে প্রয়োজনীয় প্রশ্ন খোঁজা ও ব্যবহার।

### 3. Student (শিক্ষার্থী)

- শ্রেণি ও বিষয় অনুযায়ী প্রশ্ন দেখা।
- প্রশ্ন ব্যাংক থেকে প্রয়োজনীয় প্রশ্ন খোঁজা।
- অনুমোদিত প্রশ্ন ও শিক্ষাসামগ্রী অ্যাক্সেস করা।

## প্রযুক্তি

- Next.js
- React
- TypeScript
- Tailwind CSS
- Supabase

## Installation & Setup

### 1. Repository Clone করুন

```bash
git clone https://github.com/qmqbank-rgb/my-app.git
```

### 2. Project Directory-তে প্রবেশ করুন

```bash
cd my-app
```

### 3. Dependencies Install করুন

```bash
pnpm install
```

### 4. Environment Variables সেট করুন

প্রজেক্টের Root Directory-তে `.env.local` ফাইল তৈরি করে প্রয়োজনীয় Environment Variables যুক্ত করুন।

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 5. Development Server চালু করুন

```bash
pnpm dev
```

ব্রাউজারে ভিজিট করুন:

```text
http://localhost:3000
```

## Production Build

Production Build তৈরি করতে:

```bash
pnpm build
```

Production Server চালু করতে:

```bash
pnpm start
```

## Git Workflow Guide

### পরিবর্তনগুলো দেখুন

```bash
git status
```

### পরিবর্তন Stage করুন

```bash
git add .
```

### Commit করুন

```bash
git commit -m "Describe your changes"
```

### GitHub-এ Push করুন

```bash
git push origin main
```

GitHub-এর `main` Branch-এ পরিবর্তন Push হলে Vercel-এর সঙ্গে সংযুক্ত থাকলে স্বয়ংক্রিয়ভাবে Deployment শুরু হবে।

## Security

- `.env.local` কখনো GitHub-এ Push করবেন না।
- Supabase-এর Row Level Security (RLS) যথাযথভাবে কনফিগার করুন।
- সংবেদনশীল API Key ও Secret নিরাপদে সংরক্ষণ করুন।

## License

This project is licensed under the MIT License.

**Copyright © 2025 qmqbank-rgb**

---

**Madrasah Question Bank**

*Organizing Knowledge, Simplifying Education.*
