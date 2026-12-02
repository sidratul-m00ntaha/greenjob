
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AccountPage() {
  const supabase = await createClient();

  // Verify the authenticated user on the server.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  // Read the user's profile from PostgreSQL.
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, role")
    .eq("id", user.id)
    .maybeSingle();

  const displayName =
    profile?.display_name ||
    user.user_metadata?.full_name ||
    "GreenPath Member";

  const emailVerified = Boolean(user.email_confirmed_at);

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="mx-auto max-w-5xl">

        {/* Welcome section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-deep">
            Welcome, {displayName}!
          </h1>
          <p className="mt-2 text-gray-600">
            Manage your GreenPath account and membership.
          </p>
        </div>

        {/* Account information */}
        <div className="mb-6 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-bold text-deep">
            My Profile
          </h2>

          <div className="space-y-4 text-sm">
            <div>
              <p className="text-gray-500">Full Name</p>
              <p className="font-medium text-deep">
                {displayName}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Email</p>
              <p className="font-medium text-deep">
                {user.email}
              </p>
            </div>

            <div>
              <p className="text-gray-500">
                Email Verification
              </p>
              <p
                className={
                  emailVerified
                    ? "font-medium text-green-700"
                    : "font-medium text-orange-600"
                }
              >
                {emailVerified
                  ? "Verified"
                  : "Not verified"}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Account Role</p>
              <p className="font-medium capitalize text-deep">
                {profile?.role || "User"}
              </p>
            </div>
          </div>
        </div>

        {/* Membership */}
        <div className="mb-6 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-deep">
            Membership
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-deep">
                Free Access
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Premium membership is coming soon.
              </p>
            </div>

            <span className="rounded-full bg-green-100 px-4 py-2 text-sm font-medium text-green-800">
              Free Preview
            </span>
          </div>

          <p className="mt-4 text-xs text-gray-500">
            Subscription billing is not enabled yet.
          </p>
        </div>

        {/* Future account features */}
        <div className="mb-6 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-deep">
            Account Features
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              "My Job Postings",
              "Saved Jobs",
              "Job Notifications",
              "Rewards & Points",
            ].map((feature) => (
              <div
                key={feature}
                className="rounded-xl border border-gray-200 p-4"
              >
                <p className="font-medium text-deep">
                  {feature}
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Coming soon
                </p>
              </div>
            ))}
          </div>
        </div>

        <Link
          href="/jobs"
          className="inline-block rounded-full bg-lime px-6 py-3 font-semibold text-deep"
        >
          Explore Jobs
        </Link>
      </div>
    </main>
  );
}
