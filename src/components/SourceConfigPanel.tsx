import React, { useRef, useState } from "react";
import {
  FileText,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  X,
  FileSpreadsheet,
  Loader2,
  BookOpen,
} from "lucide-react";
import type {
  AssessmentConfig,
  AssessmentType,
  BloomLevel,
  DifficultyLevel,
  QuestionFormat,
  SectionBlueprint,
  UploadedSourceFile,
} from "../types/assessment";
import {
  QUESTION_FORMAT_LABELS,
  SAMPLE_LECTURE_NOTES,
  createDefaultSections,
} from "../data/presets";

interface SourceConfigPanelProps {
  files: UploadedSourceFile[];
  onAddFiles: (newFiles: UploadedSourceFile[]) => void;
  onRemoveFile: (id: string) => void;
  pastedNotes: string;
  onPastedNotesChange: (val: string) => void;
  config: AssessmentConfig;
  onConfigChange: (next: AssessmentConfig) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  errorMessage: string | null;
}

const BLOOM_OPTIONS: BloomLevel[] = [
  "Remembering",
  "Understanding",
  "Applying",
  "Analyzing",
  "Evaluating",
];

const DIFFICULTY_OPTIONS: DifficultyLevel[] = [
  "Foundational",
  "Balanced",
  "Rigorous",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function classifyFileKind(
  name: string,
  mime: string
): UploadedSourceFile["kind"] | null {
  const lower = name.toLowerCase();
  const m = mime.toLowerCase();
  if (lower.endsWith(".pdf") || m === "application/pdf") return "pdf";
  if (
    lower.endsWith(".docx") ||
    m ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "word";
  }
  if (
    m.startsWith("image/") ||
    [".png", ".jpg", ".jpeg", ".webp", ".gif"].some((ext) =>
      lower.endsWith(ext)
    )
  ) {
    return "image";
  }
  if (
    m.startsWith("text/") ||
    [".txt", ".md", ".csv"].some((ext) => lower.endsWith(ext))
  ) {
    return "text";
  }
  return null;
}

export const SourceConfigPanel: React.FC<SourceConfigPanelProps> = ({
  files,
  onAddFiles,
  onRemoveFile,
  pastedNotes,
  onPastedNotesChange,
  config,
  onConfigChange,
  onGenerate,
  isGenerating,
  errorMessage,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const [showNotesBox, setShowNotesBox] = useState(false);

  const totalMarks = config.sections.reduce(
    (sum, s) => sum + s.questionCount * s.marksPerQuestion,
    0
  );
  const totalQuestions = config.sections.reduce(
    (sum, s) => sum + s.questionCount,
    0
  );

  const processFileList = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFileWarning(null);

    const parsed: UploadedSourceFile[] = [];
    for (const file of Array.from(fileList)) {
      if (file.name.toLowerCase().endsWith(".doc")) {
        setFileWarning(
          `"${file.name}" uses the legacy .doc binary format. Please re-save as .docx or .pdf before uploading.`
        );
        continue;
      }

      const kind = classifyFileKind(file.name, file.type);
      if (!kind) {
        setFileWarning(
          `"${file.name}" is not a supported format. Upload PDF, Word (.docx), Image (PNG/JPG/WEBP), or TXT/MD files.`
        );
        continue;
      }

      if (file.size > 20 * 1024 * 1024) {
        setFileWarning(
          `"${file.name}" exceeds the 20 MB per-file upload limit.`
        );
        continue;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read file."));
        reader.readAsDataURL(file);
      });

      parsed.push({
        id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: file.type || (kind === "pdf" ? "application/pdf" : "application/octet-stream"),
        sizeBytes: file.size,
        kind,
        dataBase64: dataUrl,
        previewUrl: kind === "image" ? dataUrl : undefined,
      });
    }

    if (parsed.length > 0) {
      onAddFiles(parsed);
    }
  };

  const handleAssessmentTypeSwitch = (nextType: AssessmentType) => {
    const nextDuration =
      nextType === "CAT" ? 60 : nextType === "Exam" ? 180 : 20;
    onConfigChange({
      ...config,
      assessmentType: nextType,
      durationMinutes: nextDuration,
      sections: createDefaultSections(nextType),
    });
  };

  const handleBloomToggle = (level: BloomLevel) => {
    const exists = config.bloomFocus.includes(level);
    const updated = exists
      ? config.bloomFocus.filter((b) => b !== level)
      : [...config.bloomFocus, level];
    if (updated.length === 0) return;
    onConfigChange({ ...config, bloomFocus: updated });
  };

  const handleSectionUpdate = (
    id: string,
    patch: Partial<SectionBlueprint>
  ) => {
    onConfigChange({
      ...config,
      sections: config.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const handleAddSection = () => {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const nextLetter = letters[config.sections.length] || `${config.sections.length + 1}`;
    const newSection: SectionBlueprint = {
      id: `sec_${Date.now()}`,
      label: `Section ${nextLetter}`,
      title: "Structured Analysis",
      questionFormat: "structured",
      questionCount: 2,
      marksPerQuestion: 5,
      instructions: "Answer ALL questions in this section.",
    };
    onConfigChange({
      ...config,
      sections: [...config.sections, newSection],
    });
  };

  const handleRemoveSection = (id: string) => {
    if (config.sections.length <= 1) return;
    onConfigChange({
      ...config,
      sections: config.sections.filter((s) => s.id !== id),
    });
  };

  const handleLoadSample = () => {
    setShowNotesBox(true);
    onPastedNotesChange(SAMPLE_LECTURE_NOTES);
    onConfigChange({
      ...config,
      courseCode: "CSC 312",
      courseTitle: "Database Management Systems",
    });
  };

  const canGenerate =
    (files.length > 0 || pastedNotes.trim().length > 0) &&
    config.sections.length > 0 &&
    !isGenerating;

  return (
    <aside className="no-print w-full lg:w-[460px] shrink-0 space-y-6">
      {/* 1. Source Materials */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              1. Study Materials
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              PDFs · Word (.docx) · Images of notes or diagrams
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadSample}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
          >
            Load Sample Notes
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void processFileList(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
            isDragging
              ? "border-blue-600 bg-blue-50/60"
              : "border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          <Upload className="h-5 w-5 text-slate-500 mb-2" />
          <p className="text-sm font-medium text-slate-800">
            Drop PDFs, Word docs, or images here
          </p>
          <p className="text-xs text-slate-500 mt-1">
            or click to browse from your device (up to 20 MB per file)
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,.gif,.txt,.md"
            className="hidden"
            onChange={(e) => {
              void processFileList(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {fileWarning && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {fileWarning}
          </div>
        )}

        {files.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {files.map((file) => (
              <li
                key={file.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {file.previewUrl ? (
                    <img
                      src={file.previewUrl}
                      alt={file.name}
                      className="h-9 w-9 rounded object-cover border border-slate-200 shrink-0"
                    />
                  ) : file.kind === "pdf" ? (
                    <div className="flex h-9 w-9 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                  ) : file.kind === "word" ? (
                    <div className="flex h-9 w-9 items-center justify-center rounded border border-slate-200 bg-slate-50 text-blue-700 shrink-0">
                      <FileSpreadsheet className="h-4 w-4" />
                    </div>
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 shrink-0">
                      <ImageIcon className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {file.name}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {file.kind.toUpperCase()} · {formatBytes(file.sizeBytes)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  aria-label={`Remove ${file.name}`}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowNotesBox((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>
              {showNotesBox || pastedNotes
                ? "Hide supplementary notes"
                : "Or paste lecture notes / syllabus outline"}
            </span>
          </button>

          {(showNotesBox || pastedNotes.length > 0) && (
            <div className="mt-2.5">
              <textarea
                value={pastedNotes}
                onChange={(e) => onPastedNotesChange(e.target.value)}
                rows={4}
                placeholder="Paste syllabus topics, lecture text, or key definitions..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          )}
        </div>
      </section>

      {/* 2. Assessment Format & Metadata */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            2. Assessment Blueprint
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure format, course header, and cognitive difficulty
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Assessment Format
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ["CAT", "CAT"],
                ["Exam", "Final Exam"],
                ["Quiz", "Short Quiz"],
              ] as Array<[AssessmentType, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => handleAssessmentTypeSwitch(val)}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  config.assessmentType === val
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="course-code"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Course Code
            </label>
            <input
              id="course-code"
              type="text"
              value={config.courseCode}
              onChange={(e) =>
                onConfigChange({ ...config, courseCode: e.target.value })
              }
              placeholder="e.g. BIO 204"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="duration-mins"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Duration (Mins)
            </label>
            <input
              id="duration-mins"
              type="number"
              min={5}
              max={360}
              value={config.durationMinutes}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  durationMinutes: Math.max(5, Number(e.target.value) || 30),
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="course-title"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Course / Subject Title
          </label>
          <input
            id="course-title"
            type="text"
            value={config.courseTitle}
            onChange={(e) =>
              onConfigChange({ ...config, courseTitle: e.target.value })
            }
            placeholder="e.g. Organic Chemistry II"
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="institution-name"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Institution / School
            </label>
            <input
              id="institution-name"
              type="text"
              value={config.institutionName}
              onChange={(e) =>
                onConfigChange({ ...config, institutionName: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="academic-term"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Semester / Term
            </label>
            <input
              id="academic-term"
              type="text"
              value={config.academicTerm}
              onChange={(e) =>
                onConfigChange({ ...config, academicTerm: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Difficulty Calibration
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            {DIFFICULTY_OPTIONS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onConfigChange({ ...config, difficulty: lvl })}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  config.difficulty === lvl
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 mb-1.5">
            Cognitive Focus (Bloom&apos;s Taxonomy)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {BLOOM_OPTIONS.map((level) => {
              const active = config.bloomFocus.includes(level);
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleBloomToggle(level)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "border-blue-700 bg-blue-50 text-blue-800"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={config.includeDiagrams !== false}
            onChange={(e) =>
              onConfigChange({ ...config, includeDiagrams: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-700"
          />
          <div>
            <span className="block text-xs font-medium text-slate-800">
              Include Exam Diagrams &amp; Figures
            </span>
            <span className="block text-[11px] text-slate-500">
              Generate labeled schematics, charts, flow diagrams, or geometries
              for relevant questions
            </span>
          </div>
        </label>
      </section>

      {/* 3. Section Structure */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              3. Question Sections
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {totalQuestions} Questions · {totalMarks} Total Marks
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddSection}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Section
          </button>
        </div>

        <div className="divide-y divide-slate-200">
          {config.sections.map((section) => (
            <div key={section.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <input
                    type="text"
                    value={section.label}
                    onChange={(e) =>
                      handleSectionUpdate(section.id, { label: e.target.value })
                    }
                    aria-label="Section label"
                    className="w-24 rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={section.title}
                    onChange={(e) =>
                      handleSectionUpdate(section.id, { title: e.target.value })
                    }
                    aria-label="Section title"
                    className="flex-1 min-w-0 rounded border border-slate-200 px-2 py-1 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                {config.sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(section.id)}
                    aria-label={`Remove ${section.label}`}
                    className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <select
                    value={section.questionFormat}
                    onChange={(e) =>
                      handleSectionUpdate(section.id, {
                        questionFormat: e.target.value as QuestionFormat,
                      })
                    }
                    aria-label="Question format"
                    className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    {Object.entries(QUESTION_FORMAT_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <label className="sr-only">Questions count</label>
                  <div className="flex items-center rounded border border-slate-200 px-2 py-1">
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={section.questionCount}
                      onChange={(e) =>
                        handleSectionUpdate(section.id, {
                          questionCount: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full text-xs font-mono tabular-nums text-slate-900 focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-400 ml-1">Q</span>
                  </div>
                </div>
                <div className="col-span-3">
                  <label className="sr-only">Marks per question</label>
                  <div className="flex items-center rounded border border-slate-200 px-2 py-1">
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={section.marksPerQuestion}
                      onChange={(e) =>
                        handleSectionUpdate(section.id, {
                          marksPerQuestion: Math.max(
                            1,
                            Number(e.target.value) || 1
                          ),
                        })
                      }
                      className="w-full text-xs font-mono tabular-nums text-slate-900 focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-400 ml-1">mk</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div>
          <label
            htmlFor="examiner-notes"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Focus Guidance (Optional)
          </label>
          <input
            id="examiner-notes"
            type="text"
            value={config.additionalInstructions}
            onChange={(e) =>
              onConfigChange({
                ...config,
                additionalInstructions: e.target.value,
              })
            }
            placeholder="e.g. Emphasize Week 4 diagrams and scenario questions"
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        {errorMessage && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          onClick={onGenerate}
          disabled={!canGenerate}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                Analyzing Sources & Drafting {config.assessmentType}...
              </span>
            </>
          ) : (
            <span>
              Generate {config.assessmentType} ({totalMarks} Marks)
            </span>
          )}
        </button>
      </section>
    </aside>
  );
};
