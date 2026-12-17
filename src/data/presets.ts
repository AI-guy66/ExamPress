import type {
  AssessmentConfig,
  AssessmentType,
  QuestionFormat,
  SectionBlueprint,
} from "../types/assessment";

export const QUESTION_FORMAT_LABELS: Record<QuestionFormat, string> = {
  mcq: "Multiple Choice",
  true_false: "True / False",
  fill_blank: "Fill in the Blank",
  short_answer: "Short Answer",
  structured: "Structured Questions",
  essay: "Essay / Long Response",
  problem_solving: "Problem Solving / Calculations",
};

export function createDefaultSections(type: AssessmentType): SectionBlueprint[] {
  if (type === "CAT") {
    return [
      {
        id: "sec_a",
        label: "Section A",
        title: "Objective Questions",
        questionFormat: "mcq",
        questionCount: 10,
        marksPerQuestion: 1,
        instructions: "Answer ALL questions in this section by selecting the best option.",
      },
      {
        id: "sec_b",
        label: "Section B",
        title: "Short Structured Questions",
        questionFormat: "structured",
        questionCount: 4,
        marksPerQuestion: 5,
        instructions: "Answer ALL questions in the spaces provided.",
      },
    ];
  }

  if (type === "Exam") {
    return [
      {
        id: "sec_a",
        label: "Section A",
        title: "Multiple Choice Questions",
        questionFormat: "mcq",
        questionCount: 10,
        marksPerQuestion: 1,
        instructions: "Answer ALL questions in this section.",
      },
      {
        id: "sec_b",
        label: "Section B",
        title: "Short Answer & Applied Analysis",
        questionFormat: "short_answer",
        questionCount: 5,
        marksPerQuestion: 4,
        instructions: "Answer ALL questions concisely.",
      },
      {
        id: "sec_c",
        label: "Section C",
        title: "Extended Essay & Problem Solving",
        questionFormat: "essay",
        questionCount: 2,
        marksPerQuestion: 20,
        instructions: "Answer BOTH questions thoroughly, citing relevant mechanisms or examples.",
      },
    ];
  }

  return [
    {
      id: "sec_a",
      label: "Section A",
      title: "Quick Concept Check",
      questionFormat: "mcq",
      questionCount: 5,
      marksPerQuestion: 1,
      instructions: "Select the single best answer for each item.",
    },
    {
      id: "sec_b",
      label: "Section B",
      title: "Brief Explanations",
      questionFormat: "short_answer",
      questionCount: 2,
      marksPerQuestion: 5,
      instructions: "Write concise, accurate responses.",
    },
  ];
}

export const INITIAL_CONFIG: AssessmentConfig = {
  assessmentType: "CAT",
  institutionName: "Maseno University",
  departmentName: "Department of Computer Science",
  courseCode: "CSC 312",
  courseTitle: "Database Management Systems",
  academicTerm: "Semester I · 2026/2027",
  durationMinutes: 60,
  difficulty: "Balanced",
  bloomFocus: ["Understanding", "Applying", "Analyzing"],
  sections: createDefaultSections("CAT"),
  includeDiagrams: true,
  additionalInstructions: "",
};

export const SAMPLE_LECTURE_NOTES = `LECTURE MODULE 4: RELATIONAL DATABASE DESIGN & NORMALIZATION

1. Functional Dependencies (FDs)
A functional dependency X -> Y means that if two tuples agree on attribute(s) X, they must agree on attribute(s) Y.
- Trivial FD: Y is a subset of X (e.g., {StudentID, CourseID} -> StudentID).
- Full Functional Dependency: Y depends on the entire composite key X, not any proper subset of X.
- Transitive Dependency: X -> Y and Y -> Z (where Y is not a candidate key), creating update anomalies.

2. Normal Forms
- First Normal Form (1NF): Every attribute holds atomic (indivisible) values; no repeating groups or nested tables.
- Second Normal Form (2NF): Must be in 1NF and every non-prime attribute is fully functionally dependent on the entire primary key (eliminates partial dependencies on composite keys).
- Third Normal Form (3NF): Must be in 2NF and no non-prime attribute is transitively dependent on a candidate key. Equivalently, for every non-trivial FD X -> A, either X is a superkey or A is a prime attribute.
- Boyce-Codd Normal Form (BCNF): For every non-trivial FD X -> A, X must be a superkey. Stricter than 3NF; eliminates remaining anomalies when overlapping composite candidate keys exist.

3. ACID Transaction Properties
- Atomicity: All operations of a transaction succeed together or roll back completely (all-or-nothing), enforced by the transaction recovery log.
- Consistency: A transaction moves the database from one valid state (satisfying all integrity constraints) to another valid state.
- Isolation: Concurrent transactions execute without interfering with each other's intermediate states (controlled via locking / MVCC).
- Durability: Once committed, changes survive system crashes via write-ahead logging (WAL) on non-volatile storage.

4. Concurrency Control & Indexing
- Two-Phase Locking (2PL): Growing phase (acquires locks, releases none) followed by Shrinking phase (releases locks, acquires none). Guarantees conflict serializability, though deadlocks remain possible.
- B+ Tree Indexing: Balanced multi-way search tree where all data pointers reside in linked leaf nodes, supporting both O(log n) point lookups and fast sequential range scans.`;
