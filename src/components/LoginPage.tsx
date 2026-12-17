import React from "react";
import {
  AlertCircle,
  BookOpen,
  FileText,
  Layers,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { PWAInstallButton } from "./PWAInstallButton";

interface LoginPageProps {
  onSignInWithGoogle: () => Promise<boolean>;
  onContinueOffline?: () => void;
  isBusy: boolean;
  errorMessage: string | null;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onSignInWithGoogle,
  onContinueOffline,
  isBusy,
  errorMessage,
}) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-900 flex flex-col">
      <header className="relative z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/image_3e557f89.png"
              alt="Maseno University Crest"
              referrerPolicy="no-referrer"
              className="h-9 w-auto object-contain"
            />
            <div className="h-5 w-px bg-slate-200" />
            <span className="font-display text-lg font-semibold tracking-tight text-slate-900">
              ExamPress
            </span>
          </div>

          <div className="flex items-center gap-3">
            <PWAInstallButton compact />
            {onContinueOffline && (
              <button
                type="button"
                onClick={onContinueOffline}
                className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Continue without signing in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-6 py-12 overflow-hidden">
        <img
          src="/src/assets/images/harvard_exam_hall_1797417559399.jpg"
          alt="Students taking written examinations inside a historic Harvard lecture hall"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-slate-950/88 via-slate-900/80 to-slate-950/88"
        />

        <div className="relative z-10 w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Editorial Product Overview */}
          <section className="lg:col-span-7 space-y-8 text-white">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-300">
                Academic Assessment Studio
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-[1.15]">
                Turn lecture PDFs, Word notes, and diagrams into formal CATs and
                University Examinations.
              </h1>
              <p className="text-base text-slate-200 leading-relaxed max-w-xl">
                Sign in to save generated question papers, marking schemes, and
                diagram-rich assessments to your personal library across
                devices.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-white/15">
              <div className="space-y-1.5 pt-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <FileText className="h-4 w-4 text-blue-300 shrink-0" />
                  <span>Multi-Format Ingestion</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Upload PDF handouts, .docx lecture slides, or photographed
                  board notes directly into the exam builder.
                </p>
              </div>

              <div className="space-y-1.5 pt-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Layers className="h-4 w-4 text-blue-300 shrink-0" />
                  <span>Labeled Diagrams &amp; Rubrics</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Generates crisp schematic figures alongside complete marking
                  schemes and Bloom&apos;s taxonomy balance.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <BookOpen className="h-4 w-4 text-blue-300 shrink-0" />
                  <span>Word &amp; Print-Ready Sheets</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Formatted with official cover headers, timed candidate
                  practice mode, and one-click .docx download.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 text-blue-300 shrink-0" />
                  <span>Private Cloud Library</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Every saved CAT and examination paper is protected and linked
                  strictly to your verified account.
                </p>
              </div>
            </div>
          </section>

          {/* Sign-In Card */}
          <section className="lg:col-span-5">
            <div className="rounded-xl border border-white/25 bg-white/95 backdrop-blur-md p-8 shadow-2xl space-y-6">
              <div className="space-y-2 text-center">
                <img
                  src="/assets/aistudio/image_3e557f89.png"
                  alt="Maseno University — Fountain of Excellence"
                  referrerPolicy="no-referrer"
                  className="mx-auto h-14 w-auto object-contain"
                />
                <h2 className="font-display text-2xl font-semibold text-slate-900 pt-2">
                  Sign in to ExamPress
                </h2>
                <p className="text-sm text-slate-600">
                  Use your Google account to access your saved examinations,
                  CATs, and marking schemes.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => void onSignInWithGoogle()}
                  disabled={isBusy}
                  className="w-full flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                      <span>Signing in with Google...</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="h-4 w-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                {onContinueOffline && (
                  <button
                    type="button"
                    onClick={onContinueOffline}
                    disabled={isBusy}
                    className="w-full rounded-lg border border-transparent px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  >
                    Use local browser mode without cloud sync
                  </button>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500 text-center border-t border-slate-100 pt-4">
                Your uploaded course materials are processed on demand and saved
                papers are encrypted and isolated to your account.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
