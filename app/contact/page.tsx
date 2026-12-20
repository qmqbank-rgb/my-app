
"use client";

import { motion } from "framer-motion";
import { Mail, Phone, MapPin } from "lucide-react";
import ContactForm from "@/components/ContactForm";

export default function ContactPage() {
  const supportEmail = "support@qmqbank.com";

  return (
    <section className="bg-gray-900 text-white min-h-screen py-20">
      <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-start">

        {/* Contact Information */}
        <motion.div
          initial={{ opacity: 0, x: -40 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className="space-y-8"
        >
          <div>
            <h2 className="text-4xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              Contact Us
            </h2>

            <p className="text-gray-400 leading-relaxed">
              Have a question or need assistance? Contact the QmqBank
              Support Team. We are here to help you.
            </p>
          </div>

          <div className="space-y-6 text-gray-300">

            {/* Support Email */}
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                <Mail size={22} />
              </div>

              <div>
                <p className="text-sm text-gray-500">Support Email</p>
                <a
                  href={`mailto:${supportEmail}`}
                  className="hover:text-blue-400 transition break-all"
                >
                  {supportEmail}
                </a>
              </div>
            </div>

            {/* Phone Support */}
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-purple-500/10 text-purple-400">
                <Phone size={22} />
              </div>

              <div>
                <p className="text-sm text-gray-500">Phone Support</p>
                <p>Contact via Email</p>
              </div>
            </div>

            {/* Location */}
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-pink-500/10 text-pink-400">
                <MapPin size={22} />
              </div>

              <div>
                <p className="text-sm text-gray-500">Location</p>
                <p>Bangladesh</p>
              </div>
            </div>
          </div>

          {/* Email Button */}
          <a
            href={`mailto:${supportEmail}`}
            className="inline-flex items-center gap-2 mt-4 px-6 py-3 bg-blue-600 text-white rounded-lg shadow-md hover:bg-blue-700 transition"
          >
            <Mail size={18} />
            Email Us
          </a>
        </motion.div>

        {/* Contact Form */}
        <motion.div
          initial={{ opacity: 0, x: 40 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className="bg-gray-800/60 backdrop-blur-lg border border-gray-700 rounded-2xl p-6 md:p-8 shadow-lg"
        >
          <ContactForm />
        </motion.div>

      </div>
    </section>
  );
}
