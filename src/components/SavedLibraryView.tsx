import React, { useState } from "react";
import { FileText, Search, Trash2 } from "lucide-react";
import type { AssessmentType, GeneratedAssessment } from "../types/assessment";
import { PWAInstallButton } from "./PWAInstallButton";

interface SavedLibraryViewProps {
  savedPapers: GeneratedAssessment[];
  onOpenPaper: (paper: GeneratedAssessment) => void;
  onDeletePaper: (id: string) => void;
  onGoToGenerator: () => void;
  isCloudSynced?: boolean;
}

export const SavedLibraryView: React.FC<SavedLibraryViewProps> = ({
  savedPapers,
  onOpenPaper,
  onDeletePaper,
  onGoToGenerator,
  isCloudSynced = false,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | AssessmentType>("ALL");

  const filtered = savedPapers.filter((p) => {
    const matchesType =
      filterType === "ALL" || p.assessmentType === filterType;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.courseTitle.toLowerCase().includes(q) ||
      p.courseCode.toLowerCase().includes(q) ||
      p.title.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Saved Assessments Library
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isCloudSynced
              ? "Reopen, print, export, or practice examinations and CATs synced to your account."
              : "Reopen, print, export, or practice previously generated exams and CATs stored in your browser."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search course or title..."
              className="rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(["ALL", "CAT", "Exam", "Quiz"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterType === t
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t === "ALL" ? "All" : t}
              </button>
            ))}
          </div>

          <PWAInstallButton compact />
        </div>
      </div>

      {savedPapers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
          <FileText className="h-8 w-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">
            No saved assessments yet
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Generate a CAT or Examination from your PDFs, Word documents, or
            images and click Save Paper to keep it here for quick access.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToGenerator}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Create First Assessment
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          No saved papers match your current search or filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
          {filtered.map((paper) => {
            const totalQ = paper.sections.reduce(
              (acc, s) => acc + s.questions.length,
              0
            );
            const dateStr = new Date(paper.createdAt).toLocaleDateString(
              undefined,
              {
                year: "numeric",
                month: "short",
                day: "numeric",
              }
            );
            return (
              <div
                key={paper.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold text-slate-900 truncate">
                    {paper.courseCode ? `${paper.courseCode} · ` : ""}
                    {paper.courseTitle}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {paper.assessmentType} · {totalQ} Questions ·{" "}
                    {paper.totalMarks} Marks · {paper.durationMinutes} Mins ·
                    Saved {dateStr}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenPaper(paper)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    Open Paper
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePaper(paper.id)}
                    aria-label={`Delete ${paper.courseTitle}`}
                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
