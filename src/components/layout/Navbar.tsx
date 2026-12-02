
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";
import { Logo } from "./Logo";

// Public pages remain available to everyone.
const navLinks = [
  { href: "/jobs", label: "Find Jobs" },
  { href: "/timeline", label: "Deadlines" },
  { href: "/dashboard", label: "Dashboard" },
];

// Personal pages are available to signed-in users.
const accountLinks = [
  { href: "/my-opportunities", label: "My Opportunities" },
  { href: "/account", label: "My Account" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  // Authentication and administrator state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminUserId, setAdminUserId] = useState<string | null>(null);

  // Navigation and logout state
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const accountRef = useRef<HTMLDivElement>(null);

  /**
   * 1. Listen for Supabase authentication changes.
   *
   * This updates the navbar when someone signs in,
   * signs out, or their session changes.
   */
  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  /**
   * 2. Check the authenticated user's role.
   *
   * We read the role from the profiles table rather
   * than trusting an email address or browser value.
   *
   * Database queries run outside the auth callback.
   */
  useEffect(() => {
    let active = true;

    setAdminUserId(null);

    if (!user?.id) {
      return;
    }

    const currentUserId = user.id;
    const supabase = createClient();

    async function checkAdminRole() {
      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", currentUserId)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setAdminUserId(null);
        return;
      }

      const isAdmin =
        data?.role === "admin" ||
        data?.role === "super_admin";

      setAdminUserId(
        isAdmin ? currentUserId : null
      );
    }

    void checkAdminRole();

    return () => {
      active = false;
    };
  }, [user?.id]);

  /**
   * 3. Close menus when navigating to another page.
   */
  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  /**
   * 4. Close the desktop dropdown when clicking
   * outside it or pressing Escape.
   */
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        accountRef.current &&
        !accountRef.current.contains(event.target as Node)
      ) {
        setAccountOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountOpen(false);
        setMobileOpen(false);
      }
    }

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );
    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  // Display the user's name or email prefix.
  const metadataName = user?.user_metadata?.full_name;

  const displayName =
    typeof metadataName === "string" && metadataName.trim()
      ? metadataName.trim()
      : user?.email?.split("@")[0] || "Member";

  const initial =
    displayName.charAt(0).toUpperCase() || "U";

  const isSignedIn = !authLoading && user !== null;
  const isGuest = !authLoading && user === null;

  // Administrator navigation is shown only
  // after the role lookup succeeds.
  const isAdmin =
    isSignedIn && adminUserId === user?.id;

  function isActive(href: string) {
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  /**
   * 5. End the Supabase session.
   */
  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      setUser(null);
      setAdminUserId(null);
      setAccountOpen(false);
      setMobileOpen(false);

      router.replace("/");
      router.refresh();
    } catch {
      setLogoutError(
        "Unable to sign out. Please try again."
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-deep/5 bg-white/90 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">

        {/* Brand logo - updated in Logo.tsx next */}
        <Logo />

        {/* Desktop navigation */}
        <div className="hidden items-center gap-1 lg:flex">

          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={
                isActive(link.href) ? "page" : undefined
              }
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors hover:text-forest ${
                isActive(link.href)
                  ? "bg-plant/60 text-forest"
                  : "text-deep/80"
              }`}
            >
              {link.label}
            </Link>
          ))}

          {/* Checking authentication */}
          {authLoading && (
            <div
              className="ml-3 h-10 w-10 animate-pulse rounded-full bg-gray-100"
              aria-label="Checking account"
            />
          )}

          {/* Signed-in profile dropdown */}
          {isSignedIn && (
            <div
              className="relative ml-4"
              ref={accountRef}
            >
              <button
                type="button"
                onClick={() =>
                  setAccountOpen((previous) => !previous)
                }
                aria-label={
                  accountOpen
                    ? "Close account menu"
                    : "Open account menu"
                }
                aria-expanded={accountOpen}
                aria-controls="account-dropdown"
                aria-haspopup="true"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 font-bold text-green-800 transition-colors hover:bg-green-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
              >
                {initial}
              </button>

              {accountOpen && (
                <div
                  id="account-dropdown"
                  className="absolute right-0 top-full mt-3 w-72 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl"
                >
                  {/* User information */}
                  <div className="border-b border-gray-100 px-5 py-4">
                    <p className="font-semibold text-deep">
                      {displayName}
                    </p>

                    <p className="mt-1 truncate text-xs text-gray-500">
                      {user?.email}
                    </p>

                    <span className="mt-3 inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                      {isAdmin
                        ? "Administrator"
                        : "Free Account"}
                    </span>
                  </div>

                  {/* Personal dashboard and account */}
                  <div className="py-2">
                    {accountLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() =>
                          setAccountOpen(false)
                        }
                        className={`block px-5 py-3 text-sm font-medium transition-colors hover:bg-green-50 ${
                          isActive(link.href)
                            ? "bg-green-50 text-forest"
                            : "text-deep"
                        }`}
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>

                  {/* Admin-only navigation */}
                  {isAdmin && (
                    <div className="border-t border-gray-100 py-2">
                      <Link
                        href="/admin"
                        onClick={() =>
                          setAccountOpen(false)
                        }
                        className={`block px-5 py-3 text-sm font-semibold transition-colors hover:bg-green-50 ${
                          isActive("/admin")
                            ? "bg-green-50 text-forest"
                            : "text-deep"
                        }`}
                      >
                        Admin Dashboard
                      </Link>
                    </div>
                  )}

                  {/* Logout */}
                  <div className="border-t border-gray-100 p-2">
                    {logoutError && (
                      <p
                        role="alert"
                        className="px-3 py-2 text-xs text-red-600"
                      >
                        {logoutError}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {loggingOut
                        ? "Signing out..."
                        : "Sign Out"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Guest login */}
          {isGuest && (
            <Link
              href="/login"
              className="ml-3 rounded-full bg-lime px-6 py-2.5 text-sm font-semibold text-deep transition hover:brightness-95"
            >
              Log In
            </Link>
          )}
        </div>

        {/* Mobile navigation controls */}
        <div className="flex items-center gap-2 lg:hidden">

          {isSignedIn && (
            <Link
              href="/account"
              aria-label="My account"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 font-bold text-green-800"
            >
              {initial}
            </Link>
          )}

          <button
            type="button"
            onClick={() =>
              setMobileOpen((previous) => !previous)
            }
            aria-label={
              mobileOpen ? "Close menu" : "Open menu"
            }
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            className="flex h-10 w-10 items-center justify-center rounded-full text-deep transition-colors hover:bg-green-50"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {mobileOpen ? (
                <>
                  <line
                    x1="5"
                    y1="5"
                    x2="19"
                    y2="19"
                  />
                  <line
                    x1="19"
                    y1="5"
                    x2="5"
                    y2="19"
                  />
                </>
              ) : (
                <>
                  <line
                    x1="4"
                    y1="7"
                    x2="20"
                    y2="7"
                  />
                  <line
                    x1="4"
                    y1="12"
                    x2="20"
                    y2="12"
                  />
                  <line
                    x1="4"
                    y1="17"
                    x2="20"
                    y2="17"
                  />
                </>
              )}
            </svg>
          </button>
        </div>
      </nav>

      {/* Mobile navigation panel */}
      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="border-t border-gray-100 bg-white px-4 pb-5 pt-2 lg:hidden"
        >
          {/* Public pages */}
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className={`block rounded-xl px-4 py-3 text-sm font-medium transition-colors hover:bg-green-50 ${
                isActive(link.href)
                  ? "bg-green-50 text-forest"
                  : "text-deep"
              }`}
            >
              {link.label}
            </Link>
          ))}

          {/* Signed-in mobile navigation */}
          {isSignedIn && (
            <div className="mt-3 border-t border-gray-100 pt-3">
              <p className="px-4 py-2 text-sm font-semibold text-deep">
                {displayName}
              </p>

              {accountLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-xl px-4 py-3 text-sm font-medium text-deep transition-colors hover:bg-green-50"
                >
                  {link.label}
                </Link>
              ))}

              {/* Visible only for administrators */}
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-xl px-4 py-3 text-sm font-semibold text-forest transition-colors hover:bg-green-50"
                >
                  Admin Dashboard
                </Link>
              )}

              {logoutError && (
                <p
                  role="alert"
                  className="px-4 py-2 text-xs text-red-600"
                >
                  {logoutError}
                </p>
              )}

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full rounded-xl px-4 py-3 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                {loggingOut
                  ? "Signing out..."
                  : "Sign Out"}
              </button>
            </div>
          )}

          {/* Guest mobile login */}
          {isGuest && (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="mt-3 block rounded-full bg-lime px-5 py-3 text-center text-sm font-semibold text-deep"
            >
              Log In
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
