"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  Factory,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PhoneCall,
  Receipt,
  Search,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/campaigns", label: "Campaigns", icon: Search },
  { href: "/plants", label: "Ranked Plants", icon: Factory },
  { href: "/leads", label: "Leads", icon: Building2 },
  { href: "/inbox", label: "Inbox", icon: MessageSquare },
  { href: "/demos", label: "Demos", icon: Calendar },
  { href: "/pipeline", label: "Pipeline", icon: TrendingUp },
  { href: "/opportunities", label: "Deals", icon: Briefcase },
  { href: "/quotes", label: "Quotes", icon: FileText },
  { href: "/orders", label: "Orders", icon: Receipt },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/review", label: "Review Queue", icon: ClipboardCheck },
  { href: "/imports", label: "CSV Import", icon: FileSpreadsheet },
  { href: "/calls", label: "Calls (Demo)", icon: PhoneCall },
  { href: "/settings", label: "Policy", icon: ShieldCheck },
] as const;

export function PortalNav({
  userEmail,
  userRole,
  csrfToken,
}: {
  userEmail: string;
  userRole: string;
  csrfToken: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    setSigningOut(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: {
          "X-CSRF-Token": csrfToken,
        },
      });
      if (!response.ok) {
        setError("Could not sign out. Try again.");
        setSigningOut(false);
        return;
      }
      router.push("/login");
      router.refresh();
    } catch {
      setError("Network error while signing out.");
      setSigningOut(false);
    }
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col bg-slate-900 text-slate-100">
      <div className="border-b border-slate-800 px-5 py-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-blue-400">
          OSWAR Teck
        </div>
        <div className="mt-0.5 text-base font-semibold text-white">
          Lead Intelligence
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Lead Intelligence">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="truncate text-xs font-medium text-white">
          {userEmail}
        </div>
        <div className="text-xs capitalize text-slate-400">{userRole}</div>
        {error ? (
          <p className="mt-2 text-xs text-rose-300" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{signingOut ? "Signing out..." : "Sign out"}</span>
        </button>
      </div>
    </aside>
  );
}
