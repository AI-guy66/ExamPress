import React from "react";
import { PWAInstallButton } from "./PWAInstallButton";

interface FormatGuideViewProps {
  onGoToGenerator: () => void;
}

export const FormatGuideView: React.FC<FormatGuideViewProps> = ({
  onGoToGenerator,
}) => {
  return (
    <div className="mx-auto max-w-[980px] px-6 py-8 space-y-8">
      <div className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Source & Examination Format Guide
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Best practices for preparing PDFs, Word handouts, and study images
            for reliable CAT and Exam generation.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToGenerator}
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          Back to Generator
        </button>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            01. PDF Documents
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Upload lecture slides, textbook chapters, past papers, or syllabus
            handouts directly as PDF. Embedded charts, equations, and tables are
            analyzed alongside body text.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            02. Word Documents (.docx)
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Modern Microsoft Word (.docx) files are parsed cleanly for headings,
            definitions, and structured study guides. Legacy binary .doc files
            should be saved as .docx or PDF first.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            03. Images & Diagrams
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Photograph handwritten class notes, whiteboard derivations, lab
            schematics, or textbook pages in PNG, JPG, or WEBP format to build
            diagram-grounded questions.
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Recommended Assessment Presets
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
              <tr>
                <th className="px-6 py-3">Assessment Type</th>
                <th className="px-6 py-3">Typical Duration</th>
                <th className="px-6 py-3">Standard Marks</th>
                <th className="px-6 py-3">Recommended Section Mix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              <tr>
                <td className="px-6 py-3.5 font-medium text-slate-900">
                  Continuous Assessment Test (CAT)
                </td>
                <td className="px-6 py-3.5 font-mono tabular-nums">60 mins</td>
                <td className="px-6 py-3.5 font-mono tabular-nums">30 marks</td>
                <td className="px-6 py-3.5">
                  10 Multiple Choice (1 mk) + 4 Structured (5 mks)
                </td>
              </tr>
              <tr>
                <td className="px-6 py-3.5 font-medium text-slate-900">
                  End of Semester Examination
                </td>
                <td className="px-6 py-3.5 font-mono tabular-nums">180 mins</td>
                <td className="px-6 py-3.5 font-mono tabular-nums">70 marks</td>
                <td className="px-6 py-3.5">
                  10 MCQ (1 mk) + 5 Short Answer (4 mks) + 2 Essays (20 mks)
                </td>
              </tr>
              <tr>
                <td className="px-6 py-3.5 font-medium text-slate-900">
                  Classroom / Revision Quiz
                </td>
                <td className="px-6 py-3.5 font-mono tabular-nums">20 mins</td>
                <td className="px-6 py-3.5 font-mono tabular-nums">15 marks</td>
                <td className="px-6 py-3.5">
                  5 Multiple Choice (1 mk) + 2 Short Explanations (5 mks)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <h2 className="text-base font-semibold text-slate-900">
            Install ExamPress as a Standalone App
          </h2>
          <p className="text-sm text-slate-600">
            Install ExamPress on Windows, macOS, Android, or iOS to launch in a
            dedicated window and access saved papers and practice mode offline.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <PWAInstallButton />
        </div>
      </section>
    </div>
  );
};
