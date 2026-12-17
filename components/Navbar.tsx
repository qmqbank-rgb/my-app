
'use client';

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { FiBell, FiUser, FiMenu, FiX } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import type { User as SupabaseUser } from '@supabase/supabase-js';

import { useUser } from '@/context/UserContext';
import { supabase } from '@/lib/supabaseClient';
import DarkModeToggle from './DarkModeToggle';

export default function Navbar() {
  const pathname = usePathname();
  const { user: contextUser } = useUser();

  const [authUser, setAuthUser] = useState<SupabaseUser | null | undefined>(
    undefined
  );

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // সর্বশেষ Supabase Auth User
  const user = authUser === undefined ? contextUser : authUser;

  // Profile ছবির URL
  const avatarUrl =
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    '';

  // ব্যবহারকারীর নাম
  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    '';

  // নামের প্রথম অক্ষর
  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) return 'U';

    return parts
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  };

  // Supabase থেকে সর্বশেষ User তথ্য নেওয়া
  useEffect(() => {
    let active = true;

    const loadUser = async () => {
      const { data, error } = await supabase.auth.getUser();

      if (active && !error) {
        setAuthUser(data.user);
      }
    };

    void loadUser();

    return () => {
      active = false;
    };
  }, [pathname]);

  // Login, Logout ও Profile পরিবর্তন হলে User আপডেট
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Dropdown-এর বাইরে ক্লিক করলে বন্ধ হবে
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };

    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [dropdownOpen]);

  // Logout
  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(error.message);
      return;
    }

    setAuthUser(null);
    window.location.href = '/login';
  };

  // Navigation Link Style
  const linkClass = (href: string) =>
    pathname === href
      ? 'border-b-2 border-yellow-400 text-yellow-400 pb-1 transition-colors duration-200 text-lg font-semibold'
      : 'text-gray-900 dark:text-white hover:text-yellow-300 transition-colors duration-200 text-lg font-semibold';

  return (
    <nav
      className="
        sticky top-0 z-50
        bg-gradient-to-r from-blue-600/80 to-purple-600/80
        dark:from-gray-900/60 dark:to-gray-900/60
        backdrop-blur-md border-b border-white/20 dark:border-gray-700/50
        shadow-lg
      "
    >
      <div className="max-w-7xl mx-auto flex justify-between items-center py-4 px-6">

        {/* Logo */}
        <Link href="/" className="flex items-center">
          <img
            src="/qmqbank_logo.svg"
            alt="Logo"
            width={48}
            height={48}
            className="w-12 h-12 object-contain"
          />
        </Link>

        {/* Desktop Navigation */}
        <ul className="hidden md:flex items-center space-x-8">
          <li>
            <Link href="/" className={linkClass('/')}>
              Home
            </Link>
          </li>

          <li>
            <Link href="/about" className={linkClass('/about')}>
              About
            </Link>
          </li>

          <li>
            <Link href="/contact" className={linkClass('/contact')}>
              Contact
            </Link>
          </li>

          <li>
            <Link href="/dashboard" className={linkClass('/dashboard')}>
              Dashboard
            </Link>
          </li>
        </ul>

        {/* Right Side */}
        <div className="flex items-center space-x-4">

          {/* Notification */}
          <button
            type="button"
            className="relative text-gray-900 dark:text-white hover:text-yellow-300"
          >
            <FiBell size={20} />
            <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full" />
          </button>

          <DarkModeToggle />

          {/* Desktop Profile */}
          <div
            className="relative hidden md:block"
            ref={dropdownRef}
          >
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2"
            >
              {/* Profile Avatar */}
              {avatarUrl ? (
                <img
                  key={avatarUrl}
                  src={avatarUrl}
                  alt="Profile Avatar"
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-full border-2 border-yellow-400 object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : user ? (
                <div className="w-9 h-9 rounded-full bg-blue-500 text-white flex items-center justify-center text-sm font-bold">
                  {getInitials(displayName)}
                </div>
              ) : (
                <div className="w-9 h-9 rounded-full bg-gray-400 dark:bg-gray-700 flex items-center justify-center text-white">
                  <FiUser size={16} />
                </div>
              )}

              {user && (
                <span className="text-white font-semibold">
                  {displayName}
                </span>
              )}
            </button>

            {/* Dropdown */}
            <AnimatePresence>
              {dropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="
                    absolute right-0 mt-2 w-44
                    bg-white/90 dark:bg-gray-800/90
                    backdrop-blur-lg shadow-xl rounded-lg z-50
                  "
                >
                  <Link
                    href="/profile"
                    onClick={() => setDropdownOpen(false)}
                    className="block px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-900 dark:text-white"
                  >
                    Profile
                  </Link>

                  <Link
                    href="/settings"
                    onClick={() => setDropdownOpen(false)}
                    className="block px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-900 dark:text-white"
                  >
                    Settings
                  </Link>

                  <button
                    type="button"
                    className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-red-500"
                    onClick={handleLogout}
                  >
                    Logout
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            className="md:hidden text-gray-900 dark:text-white hover:text-yellow-300"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <FiX size={24} /> : <FiMenu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="
              md:hidden
              bg-gradient-to-r from-blue-600/90 to-purple-600/90
              dark:from-gray-900/80 dark:to-gray-900/80
              backdrop-blur-lg border-t border-white/20 overflow-hidden
            "
          >
            <ul className="flex flex-col space-y-2 p-4">

              {user && (
                <li className="flex items-center gap-3 border-b border-white/20 pb-3">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Profile"
                      className="w-10 h-10 rounded-full border-2 border-yellow-400 object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold">
                      {getInitials(displayName)}
                    </div>
                  )}

                  <span className="text-white font-semibold">
                    {displayName}
                  </span>
                </li>
              )}

              <li>
                <Link
                  href="/"
                  className="text-gray-900 dark:text-white"
                  onClick={() => setMobileOpen(false)}
                >
                  Home
                </Link>
              </li>

              <li>
                <Link
                  href="/about"
                  className="text-gray-900 dark:text-white"
                  onClick={() => setMobileOpen(false)}
                >
                  About
                </Link>
              </li>

              <li>
                <Link
                  href="/contact"
                  className="text-gray-900 dark:text-white"
                  onClick={() => setMobileOpen(false)}
                >
                  Contact
                </Link>
              </li>

              <li>
                <Link
                  href="/dashboard"
                  className="text-gray-900 dark:text-white"
                  onClick={() => setMobileOpen(false)}
                >
                  Dashboard
                </Link>
              </li>

              {user ? (
                <>
                  <li className="border-t border-white/20 pt-2">
                    <Link
                      href="/profile"
                      className="text-white"
                      onClick={() => setMobileOpen(false)}
                    >
                      Profile
                    </Link>
                  </li>

                  <li>
                    <button
                      type="button"
                      className="w-full text-left text-red-300"
                      onClick={handleLogout}
                    >
                      Logout
                    </button>
                  </li>
                </>
              ) : (
                <li className="border-t border-white/20 pt-2">
                  <Link
                    href="/login"
                    className="text-gray-900 dark:text-white"
                    onClick={() => setMobileOpen(false)}
                  >
                    Login
                  </Link>
                </li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
