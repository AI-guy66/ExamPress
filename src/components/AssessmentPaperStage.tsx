import React, { useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Loader2,
  Pause,
  Play,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type {
  AssessmentConfig,
  AssessmentQuestion,
  GeneratedAssessment,
} from "../types/assessment";
import { QUESTION_FORMAT_LABELS } from "../data/presets";
import { DiagramFigure } from "./DiagramFigure";

export type PaperStageMode = "paper" | "marking_scheme" | "practice";

interface AssessmentPaperStageProps {
  assessment: GeneratedAssessment | null;
  config: AssessmentConfig;
  isGenerating: boolean;
  isSaved: boolean;
  errorMessage?: string | null;
  onUpdateAssessment: (next: GeneratedAssessment) => void;
  onSaveAssessment: () => void;
  onLoadSampleAndGenerate?: () => void;
}

function formatTimer(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function normalizeAnswerCompare(val: string): string {
  return val.trim().toLowerCase().replace(/^[a-d]\.\s*/i, "");
}

function isOptionCorrect(selected: string, correctAnswer: string): boolean {
  const s = selected.trim();
  const c = correctAnswer.trim();
  if (!s || !c) return false;
  if (s.toLowerCase() === c.toLowerCase()) return true;
  const sLetter = s.match(/^([A-D])\./i)?.[1]?.toLowerCase();
  const cLetter = c.match(/^([A-D])(?:\.|$)/i)?.[1]?.toLowerCase();
  if (sLetter && cLetter && sLetter === cLetter) return true;
  return normalizeAnswerCompare(s) === normalizeAnswerCompare(c);
}

export const AssessmentPaperStage: React.FC<AssessmentPaperStageProps> = ({
  assessment,
  config,
  isGenerating,
  isSaved,
  errorMessage,
  onUpdateAssessment,
  onSaveAssessment,
  onLoadSampleAndGenerate,
}) => {
  const [stageMode, setStageMode] = useState<PaperStageMode>("paper");
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null
  );
  const [editDraft, setEditDraft] = useState<AssessmentQuestion | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);

  // Student Practice Mode state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selfMarks, setSelfMarks] = useState<Record<string, number>>({});
  const [practiceSubmitted, setPracticeSubmitted] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(
    (assessment?.durationMinutes || config.durationMinutes) * 60
  );
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSelfMarks({});
    setPracticeSubmitted(false);
    setTimerRunning(false);
    setTimerSeconds(
      (assessment?.durationMinutes || config.durationMinutes) * 60
    );
    setEditingQuestionId(null);
    setEditDraft(null);
    setStageError(null);
  }, [assessment?.id]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportDocx = async () => {
    if (!assessment) return;
    setIsExportingDocx(true);
    setStageError(null);
    try {
      const exportMode =
        stageMode === "marking_scheme" ? "marking_scheme" : "paper";
      const res = await fetch("/api/export-docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessment, mode: exportMode }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errData.error || "Failed to export Word document.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeCode = (assessment.courseCode || "Assessment").replace(
        /[^a-zA-Z0-9_-]+/g,
        "_"
      );
      a.download =
        exportMode === "marking_scheme"
          ? `${safeCode}_${assessment.assessmentType}_Marking_Scheme.docx`
          : `${safeCode}_${assessment.assessmentType}_Paper.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setStageError(
        err instanceof Error ? err.message : "Failed to export .docx file."
      );
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleStartEdit = (q: AssessmentQuestion) => {
    setEditingQuestionId(q.id);
    setEditDraft({
      ...q,
      options: q.options ? [...q.options] : [],
    });
  };

  const handleSaveEdit = (sectionId: string) => {
    if (!assessment || !editDraft) return;
    const nextSections = assessment.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      return {
        ...sec,
        questions: sec.questions.map((q) =>
          q.id === editDraft.id ? editDraft : q
        ),
      };
    });
    const nextTotal = nextSections.reduce(
      (sum, s) => sum + s.questions.reduce((qs, q) => qs + q.marks, 0),
      0
    );
    onUpdateAssessment({
      ...assessment,
      totalMarks: nextTotal,
      sections: nextSections,
    });
    setEditingQuestionId(null);
    setEditDraft(null);
  };

  const handleDeleteQuestion = (sectionId: string, questionId: string) => {
    if (!assessment) return;
    const nextSections = assessment.sections
      .map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          questions: sec.questions.filter((q) => q.id !== questionId),
        };
      })
      .filter((sec) => sec.questions.length > 0);
    const nextTotal = nextSections.reduce(
      (sum, s) => sum + s.questions.reduce((qs, q) => qs + q.marks, 0),
      0
    );
    onUpdateAssessment({
      ...assessment,
      totalMarks: nextTotal,
      sections: nextSections,
    });
  };

  const handleRegenerateQuestion = async (
    sectionId: string,
    question: AssessmentQuestion
  ) => {
    if (!assessment) return;
    setRegeneratingId(question.id);
    setStageError(null);
    try {
      const existingPrompts = assessment.sections.flatMap((s) =>
        s.questions.map((q) => q.prompt)
      );
      const res = await fetch("/api/regenerate-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          assessmentContext: {
            assessmentType: assessment.assessmentType,
            courseCode: assessment.courseCode,
            courseTitle: assessment.courseTitle,
            sourceSummary: assessment.sourceSummary,
            topicsCovered: assessment.topicsCovered,
            existingPrompts,
            includeDiagrams: config.includeDiagrams !== false,
          },
        }),
      });
      const data = (await res.json()) as {
        question?: AssessmentQuestion;
        error?: string;
      };
      if (!res.ok || !data.question) {
        throw new Error(data.error || "Could not regenerate question.");
      }
      const nextSections = assessment.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          questions: sec.questions.map((q) =>
            q.id === question.id ? data.question! : q
          ),
        };
      });
      onUpdateAssessment({
        ...assessment,
        sections: nextSections,
      });
    } catch (err) {
      setStageError(
        err instanceof Error ? err.message : "Could not regenerate question."
      );
    } finally {
      setRegeneratingId(null);
    }
  };

  // Loading Skeleton State
  if (isGenerating) {
    return (
      <div className="flex-1 min-w-0">
        <div className="rounded-xl border border-slate-200 bg-white p-8 md:p-12">
          <div className="mx-auto max-w-[740px] space-y-6">
            <div className="flex items-center gap-3 text-sm font-medium text-blue-800">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                Reading uploaded files and synthesizing{" "}
                {config.assessmentType} questions and marking guide...
              </span>
            </div>
            <div className="space-y-3 border-b border-slate-200 pb-6">
              <div className="mx-auto h-6 w-2/3 animate-pulse rounded bg-slate-100" />
              <div className="mx-auto h-4 w-1/2 animate-pulse rounded bg-slate-100" />
            </div>
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="space-y-2 py-2">
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Specimen / Empty State reflecting current configuration
  if (!assessment) {
    const previewMarks = config.sections.reduce(
      (sum, s) => sum + s.questionCount * s.marksPerQuestion,
      0
    );
    return (
      <div className="flex-1 min-w-0 space-y-4">
        {errorMessage && (
          <div className="no-print rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
            {errorMessage}
          </div>
        )}
        <div className="rounded-xl border border-slate-200 bg-white p-8 md:p-12">
          <div className="mx-auto max-w-[720px]">
            <div className="border-b-2 border-slate-900 pb-6 text-center relative">
              <img
                src="/assets/aistudio/image_3e557f89.png"
                alt="Maseno University — Fountain of Excellence"
                className="mx-auto h-16 md:h-20 w-auto object-contain mb-3"
              />
              {config.institutionName &&
                config.institutionName.trim().toLowerCase() !==
                  "maseno university" && (
                  <p className="font-display text-base font-semibold tracking-wide text-slate-900 uppercase">
                    {config.institutionName}
                  </p>
                )}
              <p className="text-sm font-medium text-slate-700">
                {config.departmentName}
              </p>
              <h1 className="font-display text-2xl font-bold text-slate-900 mt-3">
                {config.assessmentType === "CAT"
                  ? "CONTINUOUS ASSESSMENT TEST"
                  : config.assessmentType === "Exam"
                    ? "UNIVERSITY EXAMINATIONS"
                    : "CLASS ASSESSMENT QUIZ"}
              </h1>
              <p className="text-base font-semibold text-slate-900 mt-1">
                {config.courseCode || "COURSE 101"}:{" "}
                {config.courseTitle || "Untitled Assessment"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {config.academicTerm} · Live Cover Page Preview
              </p>
              {onLoadSampleAndGenerate && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={onLoadSampleAndGenerate}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0"
                  >
                    Try with Sample Notes
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 border-b border-slate-200 py-5">
              <div>
                <p className="text-xs text-slate-500">Format</p>
                <p className="text-base font-semibold text-slate-900 mt-0.5">
                  {config.assessmentType}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Time Allowed</p>
                <p className="text-base font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                  {config.durationMinutes} mins
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Target Marks</p>
                <p className="text-base font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                  {previewMarks} marks
                </p>
              </div>
            </div>

            <div className="py-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Planned Paper Structure
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {config.sections.map((sec) => (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {sec.label}: {sec.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {QUESTION_FORMAT_LABELS[sec.questionFormat]}
                      </p>
                    </div>
                    <p className="text-xs font-mono tabular-nums text-slate-700 shrink-0">
                      {sec.questionCount} × {sec.marksPerQuestion} ={" "}
                      {sec.questionCount * sec.marksPerQuestion} mks
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600 space-y-2">
              <p className="font-semibold text-slate-900">
                How ExamPress builds your assessment
              </p>
              <p>
                Upload lecture PDFs, Word handouts (.docx), or photographs of
                textbooks, whiteboards, and diagrams on the left. ExamPress
                generates a printable examination or CAT paper, an itemized
                marking scheme, and an interactive student practice session.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Practice scoring calculations
  const objectiveQuestions = assessment.sections.flatMap((s) =>
    s.questions.filter((q) => q.type === "mcq" || q.type === "true_false")
  );
  const subjectiveQuestions = assessment.sections.flatMap((s) =>
    s.questions.filter((q) => q.type !== "mcq" && q.type !== "true_false")
  );

  const objectiveEarned = objectiveQuestions.reduce((acc, q) => {
    const ans = answers[q.id] || "";
    return acc + (isOptionCorrect(ans, q.correctAnswer) ? q.marks : 0);
  }, 0);
  const objectiveMax = objectiveQuestions.reduce((acc, q) => acc + q.marks, 0);

  const subjectiveEarned = subjectiveQuestions.reduce((acc, q) => {
    return acc + (selfMarks[q.id] ?? 0);
  }, 0);
  const totalPracticeEarned = objectiveEarned + subjectiveEarned;

  return (
    <div className="flex-1 min-w-0 space-y-4">
      {/* Stage Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ["paper", "Question Paper"],
              ["marking_scheme", "Marking Scheme"],
              ["practice", "Practice Mode"],
            ] as Array<[PaperStageMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setStageMode(mode)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                stageMode === mode
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSaveAssessment}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isSaved
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {isSaved ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" />
                <span>Save Paper</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleExportDocx()}
            disabled={isExportingDocx}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isExportingDocx ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Download .docx</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {stageError && (
        <div className="no-print rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {stageError}
        </div>
      )}

      {/* Practice Mode Live Timer & Score Bar */}
      {stageMode === "practice" && (
        <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-slate-900">
              <Clock className="h-4 w-4 text-blue-700" />
              <span className="font-mono text-lg font-semibold tabular-nums">
                {formatTimer(timerSeconds)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {timerRunning ? (
                  <>
                    <Pause className="h-3 w-3" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" /> Start Timer
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(assessment.durationMinutes * 60);
                }}
                aria-label="Reset timer"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {practiceSubmitted ? (
              <div className="flex items-center gap-3">
                <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                  Score: {totalPracticeEarned} / {assessment.totalMarks}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeSubmitted(false);
                    setAnswers({});
                    setSelfMarks({});
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Retake Attempt
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPracticeSubmitted(true);
                  setTimerRunning(false);
                }}
                className="rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Submit & Grade Attempt
              </button>
            )}
          </div>
        </div>
      )}

      {/* Printable Academic Paper Sheet */}
      <article className="print-sheet rounded-xl border border-slate-200 bg-white px-6 py-8 md:px-12 md:py-12">
        <div className="mx-auto max-w-[760px]">
          {/* Academic Formal Cover Header */}
          <header className="text-center border-b-2 border-slate-900 pb-5">
            <img
              src="/assets/aistudio/image_3e557f89.png"
              alt="Maseno University — Fountain of Excellence"
              className="mx-auto h-16 md:h-20 w-auto object-contain mb-3"
            />
            {assessment.institutionName &&
              assessment.institutionName.trim().toLowerCase() !==
                "maseno university" && (
                <p className="font-display text-lg font-semibold tracking-wide text-slate-900 uppercase">
                  {assessment.institutionName}
                </p>
              )}
            {assessment.departmentName && (
              <p className="text-sm font-medium text-slate-700 mt-0.5">
                {assessment.departmentName}
              </p>
            )}
            <h1 className="font-display text-xl md:text-2xl font-bold text-slate-900 mt-3">
              {stageMode === "marking_scheme"
                ? `${assessment.title} — MARKING SCHEME`
                : assessment.title}
            </h1>
            <p className="text-base font-semibold text-slate-900 mt-1.5">
              {assessment.courseCode ? `${assessment.courseCode}: ` : ""}
              {assessment.courseTitle}
            </p>
          </header>

          {/* Paper Metadata Table */}
          <div className="grid grid-cols-2 md:grid-cols-4 border-b border-slate-300 py-3 text-xs text-slate-700 gap-3">
            <div>
              <span className="text-slate-500 block">Academic Term</span>
              <span className="font-medium text-slate-900">
                {assessment.academicTerm || "Current Term"}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Assessment Type</span>
              <span className="font-medium text-slate-900">
                {assessment.assessmentType}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Time Allowed</span>
              <span className="font-semibold text-slate-900 font-mono tabular-nums">
                {assessment.durationMinutes} Minutes
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Total Marks</span>
              <span className="font-semibold text-slate-900 font-mono tabular-nums">
                {assessment.totalMarks} Marks
              </span>
            </div>
          </div>

          {/* Candidate Identification Line (Print / Question Paper) */}
          {stageMode === "paper" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4 border-b border-slate-200 text-xs text-slate-700">
              <div className="flex items-end gap-2">
                <span className="font-medium whitespace-nowrap">
                  Student Name:
                </span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-medium whitespace-nowrap">
                  Reg / ID Number:
                </span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
            </div>
          )}

          {/* Instructions to Candidates */}
          {stageMode !== "marking_scheme" &&
            assessment.instructions.length > 0 && (
              <div className="my-5 rounded-lg border border-slate-200 bg-slate-50/60 px-5 py-4">
                <p className="text-xs font-semibold tracking-wide text-slate-900 uppercase mb-2">
                  Instructions to Candidates
                </p>
                <ol className="list-decimal list-inside space-y-1 text-sm text-slate-700">
                  {assessment.instructions.map((instr, idx) => (
                    <li key={idx}>{instr}</li>
                  ))}
                </ol>
              </div>
            )}

          {/* Marking Scheme Source Summary */}
          {stageMode === "marking_scheme" && (
            <div className="my-5 rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-4 space-y-2 text-sm">
              <p className="text-xs font-semibold tracking-wide text-slate-900 uppercase">
                Source Material Coverage
              </p>
              <p className="text-slate-700">{assessment.sourceSummary}</p>
              {assessment.topicsCovered.length > 0 && (
                <p className="text-xs text-slate-600">
                  <span className="font-medium text-slate-800">Topics: </span>
                  {assessment.topicsCovered.join(" · ")}
                </p>
              )}
              {assessment.sourceFileNames.length > 0 && (
                <p className="text-xs text-slate-500">
                  Sources: {assessment.sourceFileNames.join(" · ")}
                </p>
              )}
            </div>
          )}

          {/* Sections & Questions */}
          <div className="mt-6 space-y-8">
            {assessment.sections.map((section) => (
              <section key={section.id} className="space-y-5">
                <div className="border-b border-slate-300 pb-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      {section.label}: {section.title}
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                      {section.questions.reduce((s, q) => s + q.marks, 0)} Marks
                    </span>
                  </div>
                  {section.instructions && (
                    <p className="text-xs italic text-slate-600 mt-1">
                      {section.instructions}
                    </p>
                  )}
                </div>

                <div className="space-y-6">
                  {section.questions.map((q) => {
                    const isEditing = editingQuestionId === q.id;
                    const isRegenerating = regeneratingId === q.id;

                    if (isEditing && editDraft) {
                      return (
                        <div
                          key={q.id}
                          className="no-print rounded-lg border border-blue-200 bg-blue-50/30 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-semibold text-blue-900">
                              Editing Question {q.number}
                            </span>
                            <div className="flex items-center gap-2">
                              <label className="text-xs text-slate-600">
                                Marks:
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={50}
                                value={editDraft.marks}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    marks: Math.max(
                                      1,
                                      Number(e.target.value) || 1
                                    ),
                                  })
                                }
                                className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono tabular-nums"
                              />
                            </div>
                          </div>

                          <textarea
                            rows={3}
                            value={editDraft.prompt}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                prompt: e.target.value,
                              })
                            }
                            className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          />

                          {editDraft.options && editDraft.options.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-xs font-medium text-slate-700">
                                Options
                              </span>
                              {editDraft.options.map((opt, oIdx) => (
                                <input
                                  key={oIdx}
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const nextOpts = [
                                      ...(editDraft.options || []),
                                    ];
                                    nextOpts[oIdx] = e.target.value;
                                    setEditDraft({
                                      ...editDraft,
                                      options: nextOpts,
                                    });
                                  }}
                                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
                                />
                              ))}
                            </div>
                          )}

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Correct / Model Answer
                              </label>
                              <textarea
                                rows={2}
                                value={editDraft.correctAnswer}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    correctAnswer: e.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Marking Guide
                              </label>
                              <textarea
                                rows={2}
                                value={editDraft.markingScheme}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    markingScheme: e.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Diagram Caption (Optional)
                              </label>
                              <input
                                type="text"
                                value={editDraft.diagramCaption || ""}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    diagramCaption: e.target.value,
                                  })
                                }
                                placeholder="e.g. Figure 1: Circuit Diagram"
                                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Diagram SVG Markup (Optional)
                              </label>
                              <textarea
                                rows={2}
                                value={editDraft.diagramSvg || ""}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    diagramSvg: e.target.value,
                                  })
                                }
                                placeholder="<svg viewBox='0 0 560 280'>...</svg>"
                                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingQuestionId(null);
                                setEditDraft(null);
                              }}
                              className="rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(section.id)}
                              className="rounded-md bg-blue-700 px-3 py-1 text-xs font-medium text-white hover:bg-blue-800"
                            >
                              Save Changes
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const studentAns = answers[q.id] || "";
                    const isObjective =
                      q.type === "mcq" || q.type === "true_false";
                    const objectiveCorrect =
                      practiceSubmitted &&
                      isObjective &&
                      isOptionCorrect(studentAns, q.correctAnswer);

                    return (
                      <div
                        key={q.id}
                        className="print-question group rounded-lg border border-transparent hover:border-slate-200 px-2 py-2 -mx-2 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-baseline gap-2.5 min-w-0 flex-1">
                            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                              {q.number}.
                            </span>
                            <p className="text-[15px] leading-relaxed text-slate-900 whitespace-pre-wrap">
                              {q.prompt}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap">
                              [{q.marks} {q.marks === 1 ? "Mark" : "Marks"}]
                            </span>

                            {stageMode !== "practice" && (
                              <div className="no-print flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(q)}
                                  title="Edit question"
                                  aria-label={`Edit question ${q.number}`}
                                  className="p-1 text-slate-400 hover:text-slate-900 rounded"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRegenerateQuestion(section.id, q)
                                  }
                                  disabled={isRegenerating}
                                  title="Regenerate this question"
                                  aria-label={`Regenerate question ${q.number}`}
                                  className="p-1 text-slate-400 hover:text-blue-700 rounded disabled:opacity-50"
                                >
                                  <RefreshCw
                                    className={`h-3.5 w-3.5 ${
                                      isRegenerating ? "animate-spin" : ""
                                    }`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteQuestion(section.id, q.id)
                                  }
                                  title="Remove question"
                                  aria-label={`Remove question ${q.number}`}
                                  className="p-1 text-slate-400 hover:text-red-600 rounded"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <DiagramFigure
                          svg={q.diagramSvg}
                          caption={q.diagramCaption}
                        />

                        {/* Options for MCQ / True-False */}
                        {q.options && q.options.length > 0 && (
                          <div className="mt-2.5 pl-6 space-y-1.5">
                            {stageMode === "practice" ? (
                              <div className="space-y-1.5">
                                {q.options.map((opt, oIdx) => {
                                  const selected = studentAns === opt;
                                  const isRightOption =
                                    practiceSubmitted &&
                                    isOptionCorrect(opt, q.correctAnswer);
                                  const isWrongSelected =
                                    practiceSubmitted &&
                                    selected &&
                                    !isRightOption;

                                  return (
                                    <label
                                      key={oIdx}
                                      className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-sm cursor-pointer transition-colors ${
                                        isRightOption
                                          ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                                          : isWrongSelected
                                            ? "border-red-300 bg-red-50 text-red-950"
                                            : selected
                                              ? "border-blue-600 bg-blue-50/70 text-slate-900"
                                              : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                                      }`}
                                    >
                                      <input
                                        type="radio"
                                        name={`practice_${q.id}`}
                                        value={opt}
                                        checked={selected}
                                        disabled={practiceSubmitted}
                                        onChange={() =>
                                          setAnswers((prev) => ({
                                            ...prev,
                                            [q.id]: opt,
                                          }))
                                        }
                                        className="accent-blue-700"
                                      />
                                      <span className="flex-1">{opt}</span>
                                      {practiceSubmitted && isRightOption && (
                                        <span className="text-xs font-medium text-emerald-800">
                                          Correct
                                        </span>
                                      )}
                                      {practiceSubmitted && isWrongSelected && (
                                        <span className="text-xs font-medium text-red-800">
                                          Your Choice
                                        </span>
                                      )}
                                    </label>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-slate-800">
                                {q.options.map((opt, oIdx) => (
                                  <p key={oIdx}>{opt}</p>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Subjective Answer Box in Practice Mode */}
                        {stageMode === "practice" && !isObjective && (
                          <div className="mt-3 pl-6 space-y-2.5">
                            <textarea
                              rows={q.type === "essay" ? 5 : 3}
                              value={studentAns}
                              disabled={practiceSubmitted}
                              onChange={(e) =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.value,
                                }))
                              }
                              placeholder="Type your response here..."
                              className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none disabled:bg-slate-50"
                            />
                            {practiceSubmitted && (
                              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-900">
                                    Self-Check Marking Guide
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <label className="text-slate-600">
                                      Awarded Marks (0–{q.marks}):
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      max={q.marks}
                                      value={selfMarks[q.id] ?? 0}
                                      onChange={(e) =>
                                        setSelfMarks((prev) => ({
                                          ...prev,
                                          [q.id]: Math.min(
                                            q.marks,
                                            Math.max(
                                              0,
                                              Number(e.target.value) || 0
                                            )
                                          ),
                                        }))
                                      }
                                      className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono tabular-nums text-slate-900"
                                    />
                                  </div>
                                </div>
                                <p className="text-emerald-900">
                                  <span className="font-semibold">
                                    Model Answer:{" "}
                                  </span>
                                  {q.correctAnswer}
                                </p>
                                <p className="text-slate-700">
                                  <span className="font-semibold">
                                    Rubric:{" "}
                                  </span>
                                  {q.markingScheme}
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Practice Objective Feedback */}
                        {stageMode === "practice" &&
                          isObjective &&
                          practiceSubmitted && (
                            <div className="mt-2 pl-6 text-xs text-slate-700">
                              <span
                                className={`font-semibold ${
                                  objectiveCorrect
                                    ? "text-emerald-700"
                                    : "text-red-700"
                                }`}
                              >
                                {objectiveCorrect
                                  ? `Earned ${q.marks}/${q.marks} · `
                                  : `Earned 0/${q.marks} · `}
                              </span>
                              <span>{q.markingScheme}</span>
                            </div>
                          )}

                        {/* Marking Scheme View Details */}
                        {stageMode === "marking_scheme" && (
                          <div className="mt-3 pl-6 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm space-y-1.5">
                            <p className="flex items-start gap-2 text-emerald-900">
                              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                              <span>
                                <strong className="font-semibold">
                                  Model Answer:{" "}
                                </strong>
                                {q.correctAnswer}
                              </span>
                            </p>
                            <p className="text-slate-700 pl-6 text-xs leading-relaxed">
                              <strong className="font-semibold text-slate-900">
                                Rubric:{" "}
                              </strong>
                              {q.markingScheme}
                            </p>
                            <p className="text-slate-500 pl-6 text-xs">
                              {q.bloomLevel} · Ref: {q.sourceReference}
                            </p>
                          </div>
                        )}

                        {/* Quiet metadata footer on Question Paper screen view */}
                        {stageMode === "paper" && (
                          <p className="no-print mt-1.5 pl-6 text-xs text-slate-400">
                            {q.bloomLevel} · {q.sourceReference}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {stageMode === "practice" && practiceSubmitted && (
            <div className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Attempt Summary
                </p>
                <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                  Objective Auto-Graded: {objectiveEarned}/{objectiveMax} ·
                  Subjective Self-Checked: {subjectiveEarned}/
                  {assessment.totalMarks - objectiveMax}
                </p>
              </div>
              <p className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                Total: {totalPracticeEarned} / {assessment.totalMarks} (
                {assessment.totalMarks > 0
                  ? Math.round(
                      (totalPracticeEarned / assessment.totalMarks) * 100
                    )
                  : 0}
                %)
              </p>
            </div>
          )}

          <footer className="mt-10 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            END OF{" "}
            {stageMode === "marking_scheme"
              ? "MARKING SCHEME"
              : assessment.assessmentType.toUpperCase()}
          </footer>
        </div>
      </article>
    </div>
  );
};
