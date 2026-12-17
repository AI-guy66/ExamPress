import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import mammoth from "mammoth";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { Resvg } from "@resvg/resvg-js";
import type {
  AssessmentConfig,
  AssessmentQuestion,
  GeneratedAssessment,
} from "./src/types/assessment.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please check the Settings > Secrets panel."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface IncomingFilePayload {
  name: string;
  mimeType: string;
  dataBase64: string;
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

function detectExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}

async function extractPartsFromFiles(
  files: IncomingFilePayload[]
): Promise<{ parts: GeminiPart[]; extractedNames: string[] }> {
  const parts: GeminiPart[] = [];
  const extractedNames: string[] = [];

  for (const file of files) {
    const ext = detectExtension(file.name);
    const mime = (file.mimeType || "").toLowerCase();
    const cleanBase64 = file.dataBase64.includes(",")
      ? file.dataBase64.split(",")[1]
      : file.dataBase64;
    const buffer = Buffer.from(cleanBase64, "base64");

    if (
      ext === ".docx" ||
      mime ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value?.trim();
      if (!text) {
        throw new Error(
          `Word document "${file.name}" did not contain readable text.`
        );
      }
      parts.push({
        text: `=== SOURCE WORD DOCUMENT: ${file.name} ===\n${text}\n=== END DOCUMENT ===`,
      });
      extractedNames.push(file.name);
    } else if (ext === ".doc" || mime === "application/msword") {
      throw new Error(
        `Legacy binary .doc file "${file.name}" is not supported directly. Please save it as .docx or .pdf and upload again.`
      );
    } else if (
      ext === ".txt" ||
      ext === ".md" ||
      ext === ".csv" ||
      mime.startsWith("text/")
    ) {
      const text = buffer.toString("utf-8").trim();
      if (text) {
        parts.push({
          text: `=== SOURCE TEXT DOCUMENT: ${file.name} ===\n${text}\n=== END DOCUMENT ===`,
        });
        extractedNames.push(file.name);
      }
    } else if (ext === ".pdf" || mime === "application/pdf") {
      parts.push({ text: `Source PDF file: ${file.name}` });
      parts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: cleanBase64,
        },
      });
      extractedNames.push(file.name);
    } else if (
      mime.startsWith("image/") ||
      [".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext)
    ) {
      const resolvedMime = mime.startsWith("image/")
        ? mime
        : ext === ".png"
          ? "image/png"
          : ext === ".webp"
            ? "image/webp"
            : ext === ".gif"
              ? "image/gif"
              : "image/jpeg";
      parts.push({
        text: `Source Image (study notes, diagram, or textbook page): ${file.name}`,
      });
      parts.push({
        inlineData: {
          mimeType: resolvedMime,
          data: cleanBase64,
        },
      });
      extractedNames.push(file.name);
    } else {
      throw new Error(
        `Unsupported file format for "${file.name}". Please upload PDF, Word (.docx), Image (PNG/JPG/WEBP), or TXT/MD files.`
      );
    }
  }

  return { parts, extractedNames };
}

function buildAssessmentSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description:
          "Formal title of the assessment, e.g. 'CONTINUOUS ASSESSMENT TEST I' or 'END OF SEMESTER EXAMINATION'.",
      },
      instructions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          "3 to 5 clear instructions for students sitting the assessment (e.g. Answer ALL questions in Section A, Do not write on the question paper if separate booklet, etc.).",
      },
      sourceSummary: {
        type: Type.STRING,
        description:
          "Concise 2-3 sentence summary of the uploaded academic material that this assessment covers.",
      },
      topicsCovered: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Key topics and subtopics extracted from the source material.",
      },
      sections: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING, description: "e.g. Section A" },
            title: { type: Type.STRING, description: "e.g. Multiple Choice" },
            instructions: {
              type: Type.STRING,
              description: "Section-specific instruction line.",
            },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: {
                    type: Type.STRING,
                    description: "Question numbering like '1', '2', 'Q1', etc.",
                  },
                  prompt: {
                    type: Type.STRING,
                    description:
                      "Full, unambiguous, academically rigorous question stem.",
                  },
                  type: {
                    type: Type.STRING,
                    description:
                      "One of: mcq, true_false, fill_blank, short_answer, structured, essay, problem_solving",
                  },
                  marks: {
                    type: Type.INTEGER,
                    description: "Exact marks allocated to this question.",
                  },
                  bloomLevel: {
                    type: Type.STRING,
                    description:
                      "Bloom's taxonomy cognitive level: Remembering, Understanding, Applying, Analyzing, or Evaluating.",
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      "For mcq provide 4 options prefixed A., B., C., D.; for true_false provide ['True', 'False']; otherwise empty array [].",
                  },
                  correctAnswer: {
                    type: Type.STRING,
                    description:
                      "Exact correct option or concise model answer.",
                  },
                  markingScheme: {
                    type: Type.STRING,
                    description:
                      "Detailed marking guide / rubric showing mark allocation per point or step.",
                  },
                  sourceReference: {
                    type: Type.STRING,
                    description:
                      "Short reference to the uploaded source file, topic, or visual figure used.",
                  },
                  diagramSvg: {
                    type: Type.STRING,
                    description:
                      "Self-contained academic SVG diagram (<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 560 280\">...</svg>) illustrating a figure, flowchart, circuit, data structure, geometry, or scientific schematic referenced by the question. Empty string \"\" if no diagram is needed.",
                  },
                  diagramCaption: {
                    type: Type.STRING,
                    description:
                      "Short figure caption such as 'Figure 1: Relational ER Schema' when diagramSvg is non-empty, otherwise empty string \"\".",
                  },
                },
                required: [
                  "number",
                  "prompt",
                  "type",
                  "marks",
                  "bloomLevel",
                  "options",
                  "correctAnswer",
                  "markingScheme",
                  "sourceReference",
                  "diagramSvg",
                  "diagramCaption",
                ],
              },
            },
          },
          required: ["label", "title", "instructions", "questions"],
        },
      },
    },
    required: [
      "title",
      "instructions",
      "sourceSummary",
      "topicsCovered",
      "sections",
    ],
  };
}

function extractReadableErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof parsed.error === "object" && parsed.error?.message) {
      return parsed.error.message;
    }
    if (typeof parsed.error === "string") {
      return parsed.error;
    }
    if (parsed.message) {
      return parsed.message;
    }
  } catch {
    // raw is plain text
  }
  return raw;
}

function isTransientOrUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("500") ||
    msg.includes("INTERNAL")
  );
}

async function generateJsonWithResilience(
  ai: GoogleGenAI,
  params: {
    contents: string | { parts: GeminiPart[] };
    responseSchema: Record<string, unknown>;
    systemInstruction?: string;
    thinkingLevel?: ThinkingLevel;
  }
) {
  const attempts: Array<{ model: string; useThinking: boolean; delayMs: number }> = [
    { model: "gemini-3.5-flash-lite", useThinking: false, delayMs: 0 },
    { model: "gemini-4-hydrogen", useThinking: false, delayMs: 800 },
    { model: "gemini-3.5-flash-lite", useThinking: false, delayMs: 1800 },
    { model: "gemini-3.5-flash-lite", useThinking: false, delayMs: 2800 },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      const config: Record<string, unknown> = {
        responseMimeType: "application/json",
        responseSchema: params.responseSchema,
      };
      if (params.systemInstruction) {
        config.systemInstruction = params.systemInstruction;
      }
      if (attempt.useThinking && params.thinkingLevel) {
        config.thinkingConfig = { thinkingLevel: params.thinkingLevel };
      }
      return await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config,
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientOrUnavailableError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

function parseJsonResponse<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const readable = extractReadableErrorMessage(raw);
  if (raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message:
        "Gemini API permission denied. Please verify your API key in Settings > Secrets.",
    };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("API key not valid")) {
    return {
      status: 400,
      message:
        "Gemini API key is invalid or missing. Please check Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message:
        "Gemini API quota limit reached. Please wait a moment or upgrade your key in Settings > Secrets.",
    };
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE")) {
    return {
      status: 503,
      message: readable,
    };
  }
  return {
    status: 500,
    message: readable || "Failed to generate assessment.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "35mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/generate-assessment", async (req, res) => {
    try {
      const {
        files = [],
        pastedNotes = "",
        config,
      } = req.body as {
        files?: IncomingFilePayload[];
        pastedNotes?: string;
        config?: AssessmentConfig;
      };

      if (!config) {
        res.status(400).json({ error: "Assessment configuration is required." });
        return;
      }

      if (files.length === 0 && !pastedNotes.trim()) {
        res.status(400).json({
          error:
            "Please upload at least one PDF, Word document, or image, or paste lecture notes.",
        });
        return;
      }

      const { parts, extractedNames } = await extractPartsFromFiles(files);

      if (pastedNotes.trim()) {
        parts.push({
          text: `=== PASTED LECTURE NOTES / SYLLABUS ===\n${pastedNotes.trim()}\n=== END NOTES ===`,
        });
        extractedNames.push("Pasted Lecture Notes");
      }

      const totalMarks = config.sections.reduce(
        (sum, s) => sum + s.questionCount * s.marksPerQuestion,
        0
      );

      const sectionSpecsText = config.sections
        .map(
          (s, idx) =>
            `${idx + 1}. ${s.label}: "${s.title}" — Format: ${s.questionFormat}, Exactly ${s.questionCount} question(s), ${s.marksPerQuestion} mark(s) each (Section total: ${s.questionCount * s.marksPerQuestion} marks). Section instruction hint: "${s.instructions || "Answer all questions in this section."}"`
        )
        .join("\n");

      const includeDiagrams = config.includeDiagrams !== false;
      const diagramGuidelines = includeDiagrams
        ? `8. DIAGRAMS & FIGURES (REQUIRED): Include clear, well-labeled SVG diagrams in "diagramSvg" (with matching "diagramCaption" like "Figure 1: ...") for questions that naturally benefit from visual representation — such as flowcharts, architectures, ER/schema diagrams, trees/graphs, circuits, biological/chemical schematics, geometry figures, or coordinate plots.
   - Generate at least 2 diagram-based questions across the assessment (or at least 1 if the total question count is 3 or fewer), prioritizing structured, problem-solving, and visual comprehension questions.
   - Reference the figure explicitly in the question prompt (e.g., "Study Figure 1 below and answer the questions that follow...").
   - SVG REQUIREMENTS: Start with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 280">. Keep all shapes and labels inside x=[25..535], y=[25..255] so nothing is clipped. Use crisp black/slate textbook linework (stroke="#0f172a" stroke-width="1.75", light fills like "#ffffff" or "#f1f5f9", clean sans-serif text font-family="sans-serif" font-size="12" fill="#0f172a"). Include <defs><marker id="arrow" ...> when drawing arrows. Never include <script>, event handlers, or external URLs.
   - For questions that do NOT require a diagram, set "diagramSvg": "" and "diagramCaption": "".`
        : `8. Set "diagramSvg": "" and "diagramCaption": "" on all questions.`;

      const promptText = `You are a senior university/college academic examiner and curriculum specialist.
Generate a complete, authentic, ready-to-administer ${config.assessmentType} paper and comprehensive marking scheme strictly grounded in the uploaded source materials provided above.

ASSESSMENT METADATA:
- Assessment Type: ${config.assessmentType} (${config.assessmentType === "CAT" ? "Continuous Assessment Test" : config.assessmentType === "Exam" ? "Formal Examination" : "Short Assessment Quiz"})
- Institution: ${config.institutionName || "Academic Institution"}
- Department: ${config.departmentName || "Academic Department"}
- Course: ${config.courseCode || "COURSE 101"} — ${config.courseTitle || "Course Assessment"}
- Term / Semester: ${config.academicTerm || "Current Term"}
- Duration: ${config.durationMinutes} minutes
- Total Marks: ${totalMarks} marks
- Difficulty Calibration: ${config.difficulty}
- Target Bloom's Taxonomy Focus: ${config.bloomFocus.length > 0 ? config.bloomFocus.join(", ") : "Understanding, Applying, Analyzing"}
${config.additionalInstructions ? `- Additional Examiner Notes: ${config.additionalInstructions}` : ""}

REQUIRED SECTIONS & MARK ALLOCATION (MUST MATCH EXACT QUESTION COUNTS AND MARKS):
${sectionSpecsText}

STRICT QUALITY REQUIREMENTS:
1. Ground every single question directly in concepts, facts, diagrams, tables, formulas, or case details present in the uploaded PDFs, Word documents, images, or notes. Do NOT invent unrelated syllabus topics.
2. If an image or PDF contains diagrams, charts, equations, or handwritten notes, synthesize clear, self-contained questions testing comprehension and application of that visual content.
3. For "mcq" questions: supply 4 plausible, distinct options formatted as "A. ...", "B. ...", "C. ...", "D. ...", with only ONE unambiguous correct answer. Avoid "All of the above" crutches unless genuinely pedagogically sound.
4. For "true_false" questions: supply options ["True", "False"] and explain why in the markingScheme.
5. For "structured", "short_answer", "essay", or "problem_solving": provide clear sub-requirements matching the marks allocated, and provide an explicit point-by-point marking rubric in "markingScheme" (e.g., "1 mark for defining X; 2 marks for explaining Y; 2 marks for real example").
6. Ensure exact total marks per question and exact question count per section match the specification above.
7. Number questions sequentially across sections (1, 2, 3...) or clearly within sections.
${diagramGuidelines}`;

      parts.push({ text: promptText });

      const ai = getGeminiClient();
      const response = await generateJsonWithResilience(ai, {
        contents: { parts },
        thinkingLevel: ThinkingLevel.MEDIUM,
        responseSchema: buildAssessmentSchema(),
        systemInstruction:
          "You are an expert academic assessment author. Return strictly valid JSON matching the requested schema. Every question must be accurate, clear, fair, and directly sourced from the user's study materials.",
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        throw new Error("The AI model returned an empty response. Please try again.");
      }

      const parsed = parseJsonResponse<{
        title: string;
        instructions: string[];
        sourceSummary: string;
        topicsCovered: string[];
        sections: Array<{
          label: string;
          title: string;
          instructions: string;
          questions: Array<Omit<AssessmentQuestion, "id">>;
        }>;
      }>(rawText);

      const computedTotalMarks = parsed.sections.reduce(
        (secAcc, sec) =>
          secAcc +
          sec.questions.reduce((qAcc, q) => qAcc + (Number(q.marks) || 0), 0),
        0
      );

      const assessment: GeneratedAssessment = {
        id: `assess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        assessmentType: config.assessmentType,
        title:
          parsed.title ||
          (config.assessmentType === "CAT"
            ? "CONTINUOUS ASSESSMENT TEST"
            : config.assessmentType === "Exam"
              ? "END OF SEMESTER EXAMINATION"
              : "CLASS ASSESSMENT QUIZ"),
        institutionName: config.institutionName,
        departmentName: config.departmentName,
        courseCode: config.courseCode,
        courseTitle: config.courseTitle,
        academicTerm: config.academicTerm,
        durationMinutes: config.durationMinutes,
        totalMarks: computedTotalMarks || totalMarks,
        instructions: parsed.instructions || [],
        sourceSummary: parsed.sourceSummary || "",
        topicsCovered: parsed.topicsCovered || [],
        sourceFileNames: extractedNames,
        sections: parsed.sections.map((sec, sIdx) => ({
          id: `sec_${sIdx}_${Date.now()}`,
          label: sec.label,
          title: sec.title,
          instructions: sec.instructions,
          questions: sec.questions.map((q, qIdx) => ({
            ...q,
            id: `q_${sIdx}_${qIdx}_${Date.now()}`,
          })),
        })),
      };

      res.json({ assessment });
    } catch (err) {
      console.error("Error generating assessment:", err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/regenerate-question", async (req, res) => {
    try {
      const {
        question,
        assessmentContext,
        instruction = "Generate a fresh, non-duplicate question covering the same topic and marks.",
      } = req.body as {
        question: AssessmentQuestion;
        assessmentContext: {
          assessmentType: string;
          courseCode: string;
          courseTitle: string;
          sourceSummary: string;
          topicsCovered: string[];
          existingPrompts: string[];
          includeDiagrams?: boolean;
        };
        instruction?: string;
      };

      if (!question || !assessmentContext) {
        res.status(400).json({ error: "Question and assessment context are required." });
        return;
      }

      const wantDiagram =
        assessmentContext.includeDiagrams !== false &&
        (Boolean(question.diagramSvg) ||
          question.type === "structured" ||
          question.type === "problem_solving");

      const ai = getGeminiClient();
      const response = await generateJsonWithResilience(ai, {
        contents: `Replace the following ${assessmentContext.assessmentType} question for course "${assessmentContext.courseCode} ${assessmentContext.courseTitle}" with a new, distinct question.

COURSE MATERIAL SUMMARY:
${assessmentContext.sourceSummary}

TOPICS COVERED:
${assessmentContext.topicsCovered.join(", ")}

CURRENT QUESTION TO REPLACE (Question ${question.number}, ${question.marks} marks, format: ${question.type}):
"${question.prompt}"

EXISTING QUESTIONS IN THIS PAPER (DO NOT DUPLICATE):
${assessmentContext.existingPrompts.map((p, i) => `${i + 1}. ${p}`).join("\n")}

USER INSTRUCTION:
${instruction}

${
  wantDiagram
    ? 'Include a clean, labeled academic SVG diagram in "diagramSvg" (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 280">...</svg>) and a matching "diagramCaption" if visually helpful, otherwise set both to "".'
    : 'Set "diagramSvg": "" and "diagramCaption": "".'
}

Keep the exact question number "${question.number}", exact marks (${question.marks}), and exact format ("${question.type}").`,
        thinkingLevel: ThinkingLevel.LOW,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            number: { type: Type.STRING },
            prompt: { type: Type.STRING },
            type: { type: Type.STRING },
            marks: { type: Type.INTEGER },
            bloomLevel: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            correctAnswer: { type: Type.STRING },
            markingScheme: { type: Type.STRING },
            sourceReference: { type: Type.STRING },
            diagramSvg: { type: Type.STRING },
            diagramCaption: { type: Type.STRING },
          },
          required: [
            "number",
            "prompt",
            "type",
            "marks",
            "bloomLevel",
            "options",
            "correctAnswer",
            "markingScheme",
            "sourceReference",
            "diagramSvg",
            "diagramCaption",
          ],
        },
      });

      const rawText = (response.text ?? "").trim();
      const updated = parseJsonResponse<Omit<AssessmentQuestion, "id">>(rawText);

      res.json({
        question: {
          ...updated,
          id: question.id,
          number: question.number,
          marks: question.marks,
          type: question.type,
        },
      });
    } catch (err) {
      console.error("Error regenerating question:", err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/export-docx", async (req, res) => {
    try {
      const { assessment, mode = "paper" } = req.body as {
        assessment: GeneratedAssessment;
        mode?: "paper" | "marking_scheme";
      };

      if (!assessment) {
        res.status(400).json({ error: "Assessment payload is required." });
        return;
      }

      const isScheme = mode === "marking_scheme";
      const children: Array<Paragraph | Table> = [];

      const logoPath = path.resolve(
        __dirname,
        "public/assets/aistudio/image_3e557f89.png"
      );
      if (fs.existsSync(logoPath)) {
        const logoBuffer = fs.readFileSync(logoPath);
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [
              new ImageRun({
                type: "png",
                data: logoBuffer,
                transformation: {
                  width: 240,
                  height: 94,
                },
              }),
            ],
          })
        );
      }

      if (
        assessment.institutionName &&
        assessment.institutionName.trim().toLowerCase() !== "maseno university"
      ) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: assessment.institutionName.toUpperCase(),
                bold: true,
                size: 26,
                font: "Georgia",
              }),
            ],
          })
        );
      }

      if (assessment.departmentName) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: assessment.departmentName,
                size: 22,
                font: "Georgia",
              }),
            ],
          })
        );
      }

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: isScheme
                ? `${assessment.title} — MARKING SCHEME`
                : assessment.title,
              bold: true,
              size: 28,
              font: "Georgia",
            }),
          ],
        })
      );

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 180 },
          children: [
            new TextRun({
              text: `${assessment.courseCode ? assessment.courseCode + ": " : ""}${assessment.courseTitle}`,
              bold: true,
              size: 24,
              font: "Calibri",
            }),
          ],
        })
      );

      const metaTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                  left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                  right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                },
                children: [
                  new Paragraph({
                    spacing: { before: 60, after: 60 },
                    children: [
                      new TextRun({
                        text: `Term: ${assessment.academicTerm || "Current Term"}`,
                        size: 20,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                  left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                  right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                },
                children: [
                  new Paragraph({
                    spacing: { before: 60, after: 60 },
                    children: [
                      new TextRun({
                        text: `Time Allowed: ${assessment.durationMinutes} Minutes  |  Total Marks: ${assessment.totalMarks}`,
                        bold: true,
                        size: 20,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });
      children.push(metaTable);

      if (!isScheme) {
        children.push(
          new Paragraph({
            spacing: { before: 180, after: 140 },
            children: [
              new TextRun({
                text: "Student Name: ____________________________________    Reg / ID No.: ______________________",
                size: 20,
              }),
            ],
          })
        );
      }

      if (assessment.instructions.length > 0 && !isScheme) {
        children.push(
          new Paragraph({
            spacing: { before: 120, after: 60 },
            children: [
              new TextRun({
                text: "INSTRUCTIONS TO CANDIDATES",
                bold: true,
                size: 20,
              }),
            ],
          })
        );
        assessment.instructions.forEach((instr, i) => {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({
                  text: `${i + 1}. ${instr}`,
                  size: 20,
                }),
              ],
            })
          );
        });
      }

      for (const section of assessment.sections) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 260, after: 80 },
            children: [
              new TextRun({
                text: `${section.label.toUpperCase()}: ${section.title}`,
                bold: true,
                size: 24,
              }),
            ],
          })
        );

        if (section.instructions) {
          children.push(
            new Paragraph({
              spacing: { after: 120 },
              children: [
                new TextRun({
                  text: section.instructions,
                  italics: true,
                  size: 20,
                  color: "475569",
                }),
              ],
            })
          );
        }

        for (const q of section.questions) {
          children.push(
            new Paragraph({
              spacing: { before: 120, after: 60 },
              children: [
                new TextRun({
                  text: `${q.number}. `,
                  bold: true,
                  size: 22,
                }),
                new TextRun({
                  text: `${q.prompt} `,
                  size: 22,
                }),
                new TextRun({
                  text: `[${q.marks} ${q.marks === 1 ? "Mark" : "Marks"}]`,
                  bold: true,
                  size: 20,
                  color: "1E3A8A",
                }),
              ],
            })
          );

          if (q.diagramSvg && q.diagramSvg.includes("<svg")) {
            try {
              const safeSvg = q.diagramSvg
                .replace(/<script[\s\S]*?<\/script>/gi, "")
                .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
                .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, "");
              const resvg = new Resvg(safeSvg, {
                background: "#ffffff",
                fitTo: { mode: "width", value: 920 },
              });
              const rendered = resvg.render();
              const pngBuffer = rendered.asPng();
              const targetWidth = 440;
              const targetHeight = Math.max(
                100,
                Math.round((rendered.height / Math.max(1, rendered.width)) * targetWidth)
              );

              children.push(
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 80, after: 40 },
                  children: [
                    new ImageRun({
                      type: "png",
                      data: pngBuffer,
                      transformation: {
                        width: targetWidth,
                        height: targetHeight,
                      },
                    }),
                  ],
                })
              );

              if (q.diagramCaption) {
                children.push(
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 80 },
                    children: [
                      new TextRun({
                        text: q.diagramCaption,
                        italics: true,
                        size: 18,
                        color: "475569",
                      }),
                    ],
                  })
                );
              }
            } catch {
              // Skip invalid SVG during docx export without breaking document generation
            }
          }

          if (q.options && q.options.length > 0) {
            for (const opt of q.options) {
              children.push(
                new Paragraph({
                  indent: { left: 420 },
                  spacing: { after: 40 },
                  children: [
                    new TextRun({
                      text: opt,
                      size: 20,
                    }),
                  ],
                })
              );
            }
          }

          if (isScheme) {
            children.push(
              new Paragraph({
                indent: { left: 360 },
                spacing: { before: 60, after: 40 },
                children: [
                  new TextRun({
                    text: "Model Answer: ",
                    bold: true,
                    size: 20,
                    color: "065F46",
                  }),
                  new TextRun({
                    text: q.correctAnswer,
                    size: 20,
                    color: "065F46",
                  }),
                ],
              })
            );
            children.push(
              new Paragraph({
                indent: { left: 360 },
                spacing: { after: 100 },
                children: [
                  new TextRun({
                    text: "Marking Guide: ",
                    bold: true,
                    size: 20,
                    color: "334155",
                  }),
                  new TextRun({
                    text: `${q.markingScheme} (Ref: ${q.sourceReference})`,
                    size: 20,
                    color: "334155",
                  }),
                ],
              })
            );
          }
        }
      }

      const doc = new Document({
        sections: [{ children }],
      });

      const buffer = await Packer.toBuffer(doc);
      const safeCode = (assessment.courseCode || "Assessment")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .slice(0, 32);
      const filename = isScheme
        ? `${safeCode}_${assessment.assessmentType}_Marking_Scheme.docx`
        : `${safeCode}_${assessment.assessmentType}_Paper.docx`;

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
      res.send(buffer);
    } catch (err) {
      console.error("Error exporting DOCX:", err);
      res.status(500).json({ error: "Failed to export Word document." });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    process.env.DISABLE_HMR = "true";
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace("await wsTransport.connect(handlers);", "return;")
          .replace("wsTransport.send(data);", "return;")
          .replace("ws.send(JSON.stringify(data));", "ws?.send(JSON.stringify(data));");
        res.type("application/javascript").send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ExamPress server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
