
'use client';

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Crown, Info } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";

// Particles client-only render হবে
const Particles = dynamic(() => import("@/components/Particles"), {
  ssr: false,
});

export default function Home() {
  const [showGreeting, setShowGreeting] = useState(true);

  const featureCards = [
    {
      title: "বিভাগভিত্তিক প্রশ্ন ব্যাংক",
      description:
        "বালক, বালিকা, মাদানি নেসাবসহ বিভিন্ন বিভাগের প্রশ্ন এক জায়গায় সাজানো।",
      icon: (
        <BookOpen className="w-10 h-10 text-blue-600 dark:text-blue-400 mb-3" />
      ),
      bgColor: "bg-blue-50 dark:bg-gray-800/90",
    },
    {
      title: "জামাত ও কিতাবভিত্তিক প্রশ্ন",
      description:
        "জামাত, কিতাব, বিষয় ও শিক্ষাবর্ষ অনুযায়ী প্রয়োজনীয় প্রশ্ন খুঁজে নিন।",
      icon: (
        <Crown className="w-10 h-10 text-purple-600 dark:text-purple-400 mb-3" />
      ),
      bgColor: "bg-purple-50 dark:bg-gray-800/90",
    },
    {
      title: "প্রশ্ন ব্যাংক সম্পর্কে",
      description:
        "শিক্ষক প্রশ্ন জমা দেবেন, Admin যাচাই ও অনুমোদন করবেন এবং শিক্ষার্থীরা প্রশ্ন পড়তে পারবেন।",
      icon: (
        <Info className="w-10 h-10 text-green-600 dark:text-green-400 mb-3" />
      ),
      bgColor: "bg-green-50 dark:bg-gray-800/90",
    },
  ];

  useEffect(() => {
    const timer = setTimeout(() => setShowGreeting(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="kalpurush-font relative flex flex-col min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-white overflow-hidden">

      {/* Particles */}
      <Particles />

      {/* Hero */}
      <div className="container mx-auto px-4 sm:p-6 flex-1 flex flex-col items-center justify-center relative z-10">

        {/* Welcome Greeting */}
        <AnimatePresence>
          {showGreeting && (
            <motion.div
              key="greeting-overlay"
              initial={{
                opacity: 0,
                scale: 1.2,
                filter: "blur(6px)",
              }}
              animate={{
                opacity: 1,
                scale: 1,
                filter: "blur(0px)",
              }}
              exit={{
                opacity: 0,
                scale: 0.85,
                filter: "blur(4px)",
              }}
              transition={{ duration: 1 }}
              className="absolute flex items-center justify-center w-full px-3"
            >
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold whitespace-normal text-center leading-relaxed bg-clip-text text-transparent bg-gradient-to-r from-pink-500 via-yellow-400 to-green-400 drop-shadow-2xl animate-float">
  السلام عليكم ورحمة الله. اهلا سهلا مرحبا
</h1>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{
            opacity: showGreeting ? 0 : 1,
            y: showGreeting ? 20 : 0,
          }}
          transition={{ duration: 1, delay: 1.6 }}
          className="text-3xl sm:text-5xl md:text-6xl font-bold drop-shadow-lg text-center flex flex-wrap items-center justify-center gap-2"
        >
          <span className="animated-icon text-4xl sm:text-6xl">
            🎓
          </span>

          <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-pink-500 to-yellow-400 animate-bounce-slow">
            মাদ্রাসাভিত্তিক অনলাইন প্রশ্ন ব্যাংক
          </span>
        </motion.h1>

        {/* Description */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{
            opacity: showGreeting ? 0 : 1,
            y: showGreeting ? 10 : 0,
          }}
          transition={{ delay: 1.8, duration: 0.8 }}
          className="text-gray-700 dark:text-gray-200 text-base sm:text-lg max-w-2xl mx-auto text-center mt-4 mb-8 whitespace-normal leading-7"
        >
          বিভাগ, জামাত, কিতাব, বিষয় ও শিক্ষাবর্ষ অনুযায়ী সাজানো প্রশ্ন সংগ্রহশালা।
          শিখুন, অনুশীলন করুন এবং জ্ঞান অর্জনে এগিয়ে যান।
        </motion.p>

        {/* Login / Register Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{
            opacity: showGreeting ? 0 : 1,
            y: showGreeting ? 10 : 0,
          }}
          transition={{ delay: 2, duration: 0.8 }}
          className="flex flex-col sm:flex-row justify-center items-center gap-4 mb-12 w-full"
        >
          <Link
            href="/register"
            className="w-full sm:w-auto text-center px-6 py-3 rounded-xl bg-blue-600 text-white font-bold text-lg shadow-md hover:bg-blue-700 transition-colors"
          >
           অ্যাকাউন্ট তৈরি করুন 
          </Link>

          <Link
            href="/login"
            className="w-full sm:w-auto text-center px-6 py-3 rounded-xl border border-gray-400 dark:border-gray-600 text-gray-900 dark:text-white font-bold text-lg shadow-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            লগইন
          </Link>
        </motion.div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12 w-full max-w-6xl">
          {featureCards.map((card, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: showGreeting ? 0 : 1,
                y: showGreeting ? 10 : 0,
              }}
              transition={{
                delay: 2.2 + idx * 0.2,
                duration: 0.8,
              }}
              className={`flex flex-col items-center p-6 rounded-xl shadow-md hover:shadow-xl transition-shadow duration-300 ${card.bgColor}`}
            >
              {card.icon}

              <h2 className="text-xl font-bold mb-2 text-center dark:text-white">
                {card.title}
              </h2>

              <p className="text-center text-gray-700 dark:text-gray-200 text-base leading-6">
                {card.description}
              </p>
            </motion.div>
          ))}
        </div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{
            opacity: showGreeting ? 0 : 1,
            y: showGreeting ? 10 : 0,
          }}
          transition={{ delay: 2.8, duration: 0.8 }}
          className="text-center mb-12 px-2"
        >
          <h2 className="text-lg sm:text-xl font-bold dark:text-white mb-4">
            আপনার মাদ্রাসার পড়াশোনাকে আরও সহজ করতে প্রস্তুত?
          </h2>

          <Link
            href="/register"
            className="inline-block px-8 py-4 rounded-xl bg-green-600 text-white font-bold text-lg shadow-md hover:bg-green-700 transition-colors"
          >
            নিবন্ধন করুন
          </Link>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="bg-blue-700 dark:bg-gray-800 text-white text-center py-3 mt-auto text-base px-3">
        <p>
          © {new Date().getFullYear()} QmqBank. সর্বস্বত্ব সংরক্ষিত।
        </p>
      </footer>
    </div>
  );
}
