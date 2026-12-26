import { redirect } from "next/navigation";
import { FictionalBanner } from "@/components/fictional-banner";
import { PortalNav } from "@/components/portal-nav";
import { getCurrentSession } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function PortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let session = null;
  try {
    session = await getCurrentSession();
  } catch {
    session = null;
  }

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <PortalNav
        userEmail={session.user.email}
        userRole={session.user.role}
        csrfToken={session.csrfToken}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <FictionalBanner />
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
