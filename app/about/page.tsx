
"use client";

import { motion } from "framer-motion";
import Image from "next/image";

export default function AboutPage() {
  return (
    <section className="bg-gray-900 text-gray-100 min-h-screen py-20">
      <div className="max-w-6xl mx-auto px-6 space-y-16">

        {/* Heading */}
        <motion.h1
          initial={{ opacity: 0, y: -20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-4xl md:text-5xl font-extrabold text-center bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent"
        >
          About Us
        </motion.h1>

        {/* Intro */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="bg-gray-800/60 backdrop-blur-lg rounded-2xl shadow-lg p-8 space-y-6 text-center"
        >
          <p className="text-lg leading-relaxed">
            Welcome to{" "}
            <span className="font-semibold text-blue-400">
              QmqBank
            </span>{" "}
            — মাদ্রাসাভিত্তিক অনলাইন প্রশ্ন ব্যাংক।
          </p>

          <p className="text-gray-300 leading-relaxed max-w-3xl mx-auto">
            QmqBank একটি সমন্বিত ডিজিটাল প্ল্যাটফর্ম, যেখানে
            মাদ্রাসার বিভিন্ন বিভাগ, জামাত, কিতাব, শিক্ষাবর্ষ
            ও পরীক্ষার ধরন অনুযায়ী প্রশ্ন তৈরি, সংরক্ষণ,
            যাচাই এবং ব্যবস্থাপনা করা যায়। আমাদের লক্ষ্য হলো
            মাদ্রাসার শিক্ষক ও শিক্ষার্থীদের জন্য প্রশ্ন
            ব্যবস্থাপনাকে আরও সহজ, সুশৃঙ্খল ও কার্যকর করা।
          </p>
        </motion.div>

        {/* Mission & Vision */}
        <div className="grid md:grid-cols-2 gap-6">

          {/* Mission */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="p-6 rounded-xl bg-gray-800 border border-gray-700 hover:shadow-lg hover:shadow-blue-500/20 transition"
          >
            <h2 className="text-2xl font-bold text-blue-400 mb-3">
              Our Mission
            </h2>

            <p className="text-gray-300">
              মাদ্রাসার শিক্ষাব্যবস্থার প্রশ্নগুলোকে একটি
              সুসংগঠিত ডিজিটাল ব্যবস্থায় সংরক্ষণ করা। শিক্ষকরা
              যেন সহজে প্রশ্ন তৈরি ও জমা দিতে পারেন এবং
              শিক্ষার্থীরা যেন প্রয়োজন অনুযায়ী অনুমোদিত
              প্রশ্ন লাইব্রেরি থেকে প্রশ্ন দেখতে পারে,
              সেই ব্যবস্থা গড়ে তোলাই আমাদের লক্ষ্য।
            </p>
          </motion.div>

          {/* Vision */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="p-6 rounded-xl bg-gray-800 border border-gray-700 hover:shadow-lg hover:shadow-pink-500/20 transition"
          >
            <h2 className="text-2xl font-bold text-pink-400 mb-3">
              Our Vision
            </h2>

            <p className="text-gray-300">
              এমন একটি নির্ভরযোগ্য ডিজিটাল প্রশ্নভান্ডার
              গড়ে তোলা, যেখানে মাদ্রাসার বিভিন্ন বিভাগ,
              জামাত ও কিতাবের প্রশ্ন পরিকল্পিতভাবে সংরক্ষিত
              থাকবে। প্রযুক্তির সহায়তায় মাদ্রাসার প্রশ্ন
              ব্যবস্থাপনাকে আরও আধুনিক ও সহজলভ্য করে
              তোলাই আমাদের প্রত্যাশা।
            </p>
          </motion.div>
        </div>

        {/* Values */}
        <div className="text-center space-y-8">
          <h2 className="text-3xl font-bold text-purple-400">
            Our Values
          </h2>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                title: "সুশৃঙ্খল ব্যবস্থাপনা",
                color: "text-blue-400",
                desc: "বিভাগ, জামাত, কিতাব ও শিক্ষাবর্ষ অনুযায়ী প্রশ্ন সংরক্ষণ ও ব্যবস্থাপনা।",
              },
              {
                title: "নির্ভরযোগ্যতা",
                color: "text-green-400",
                desc: "প্রশ্ন যাচাই, অনুমোদন এবং ব্যবহারকারীর দায়িত্ব অনুযায়ী প্রবেশাধিকার নিয়ন্ত্রণ।",
              },
              {
                title: "সহযোগিতা",
                color: "text-pink-400",
                desc: "শিক্ষক, শিক্ষার্থী ও প্রশাসনের সমন্বয়ে একটি কার্যকর প্রশ্নভান্ডার গড়ে তোলা।",
              },
            ].map((val, idx) => (
              <motion.div
                key={idx}
                whileHover={{ scale: 1.05 }}
                className="p-6 bg-gray-800 rounded-xl border border-gray-700"
              >
                <h3 className={`text-xl font-semibold ${val.color} mb-2`}>
                  {val.title}
                </h3>
                <p className="text-gray-300">{val.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Team Section */}
        <div className="text-center space-y-8">
          <h2 className="text-3xl font-bold text-blue-400">
            Meet Our Team
          </h2>

          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-8">

            {/* Founder */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              whileHover={{ y: -8 }}
              className="bg-gray-800 rounded-2xl p-6 shadow-lg border border-gray-700 hover:border-blue-500 transition"
            >
              <div className="w-32 h-32 mx-auto mb-5 rounded-full overflow-hidden border-4 border-blue-500">
                <Image
                  src="/qmqbank_logo.svg"
                  alt="Hedayatullah Noman"
                  width={128}
                  height={128}
                  className="w-full h-full object-cover"
                />
              </div>

              <h3 className="text-xl font-bold text-white">
                Hedayatullah Noman
              </h3>

              <p className="text-blue-400 font-semibold mt-2">
                Founder
              </p>
            </motion.div>

            {/* Development Company */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              whileHover={{ y: -8 }}
              className="bg-gray-800 rounded-2xl p-6 shadow-lg border border-gray-700 hover:border-purple-500 transition"
            >
              <div className="w-32 h-32 mx-auto mb-5 rounded-full overflow-hidden border-4 border-purple-500">
                <Image
                  src="/qmqbank_logo.svg"
                  alt="Jadwa Developers"
                  width={128}
                  height={128}
                  className="w-full h-full object-cover"
                />
              </div>

              <h3 className="text-xl font-bold text-white">
                Jadwa Developers
              </h3>

              <p className="text-purple-400 font-semibold mt-2">
                Full-Stack Development & UI/UX Design
              </p>
            </motion.div>

            {/* Support Team */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              whileHover={{ y: -8 }}
              className="bg-gray-800 rounded-2xl p-6 shadow-lg border border-gray-700 hover:border-pink-500 transition"
            >
              <div className="w-32 h-32 mx-auto mb-5 rounded-full overflow-hidden border-4 border-pink-500">
                <Image
                  src="/qmqbank_logo.svg"
                  alt="QMQ Support Team"
                  width={128}
                  height={128}
                  className="w-full h-full object-cover"
                />
              </div>

              <h3 className="text-xl font-bold text-white">
                QMQ Support Team
              </h3>

              <p className="text-pink-400 font-semibold mt-2">
                Technical Support & User Assistance
              </p>
            </motion.div>

          </div>
        </div>

      </div>
    </section>
  );
}
