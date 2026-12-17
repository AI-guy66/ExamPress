import React from "react";
import { LogIn, LogOut } from "lucide-react";

export type AppView = "workspace" | "paper" | "library" | "guide";

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewAssessment: () => void;
  savedCount: number;
  hasActivePaper: boolean;
  userDisplayName?: string | null;
  onSignOut?: () => void;
  onOpenLogin?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  onNewAssessment,
  savedCount,
  hasActivePaper,
  userDisplayName,
  onSignOut,
  onOpenLogin,
}) => {
  const shortName = userDisplayName?.trim().split(/\s+/)[0] || "Account";

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
        <button
          type="button"
          onClick={() => onNavigate("workspace")}
          className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          ExamPress
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onNavigate("workspace")}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeView === "workspace"
                ? "border-blue-700 text-slate-900"
                : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
            }`}
          >
            Generator
          </button>
          <button
            type="button"
            onClick={() => onNavigate("paper")}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeView === "paper"
                ? "border-blue-700 text-slate-900"
                : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
            }`}
          >
            {hasActivePaper ? "Paper View" : "Specimen View"}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("library")}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeView === "library"
                ? "border-blue-700 text-slate-900"
                : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
            }`}
          >
            Saved Library{savedCount > 0 ? ` (${savedCount})` : ""}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("guide")}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeView === "guide"
                ? "border-blue-700 text-slate-900"
                : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
            }`}
          >
            Format Guide
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {userDisplayName && onSignOut ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${userDisplayName}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5 text-slate-500" />
              <span>{shortName} · Sign out</span>
            </button>
          ) : (
            onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 text-slate-500" />
                <span>Sign in</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={onNewAssessment}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            New Assessment
          </button>
        </div>
      </div>

      {/* Mobile secondary nav strip kept compact under 15% viewport height */}
      <div className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-slate-100 px-6 py-2 text-xs font-medium">
        {(
          [
            ["workspace", "Generator"],
            ["paper", hasActivePaper ? "Paper View" : "Specimen"],
            ["library", `Saved (${savedCount})`],
            ["guide", "Guide"],
          ] as Array<[AppView, string]>
        ).map(([view, label]) => (
          <button
            key={view}
            type="button"
            onClick={() => onNavigate(view)}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
              activeView === view
                ? "border-blue-700 text-slate-900"
                : "border-transparent text-slate-600"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </header>
  );
};
