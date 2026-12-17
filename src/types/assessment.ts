export type AssessmentType = 'CAT' | 'Exam' | 'Quiz';

export type QuestionFormat =
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'short_answer'
  | 'structured'
  | 'essay'
  | 'problem_solving';

export type DifficultyLevel = 'Foundational' | 'Balanced' | 'Rigorous';

export type BloomLevel =
  | 'Remembering'
  | 'Understanding'
  | 'Applying'
  | 'Analyzing'
  | 'Evaluating';

export interface UploadedSourceFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'pdf' | 'word' | 'image' | 'text';
  dataBase64: string;
  previewUrl?: string;
}

export interface SectionBlueprint {
  id: string;
  label: string;
  title: string;
  questionFormat: QuestionFormat;
  questionCount: number;
  marksPerQuestion: number;
  instructions: string;
}

export interface AssessmentConfig {
  assessmentType: AssessmentType;
  institutionName: string;
  departmentName: string;
  courseCode: string;
  courseTitle: string;
  academicTerm: string;
  durationMinutes: number;
  difficulty: DifficultyLevel;
  bloomFocus: BloomLevel[];
  sections: SectionBlueprint[];
  includeDiagrams?: boolean;
  additionalInstructions: string;
}

export interface AssessmentQuestion {
  id: string;
  number: string;
  prompt: string;
  type: QuestionFormat;
  marks: number;
  bloomLevel: string;
  options?: string[];
  diagramSvg?: string;
  diagramCaption?: string;
  correctAnswer: string;
  markingScheme: string;
  sourceReference: string;
}

export interface AssessmentSection {
  id: string;
  label: string;
  title: string;
  instructions: string;
  questions: AssessmentQuestion[];
}

export interface GeneratedAssessment {
  id: string;
  createdAt: string;
  assessmentType: AssessmentType;
  title: string;
  institutionName: string;
  departmentName: string;
  courseCode: string;
  courseTitle: string;
  academicTerm: string;
  durationMinutes: number;
  totalMarks: number;
  instructions: string[];
  sourceSummary: string;
  topicsCovered: string[];
  sourceFileNames: string[];
  sections: AssessmentSection[];
}
