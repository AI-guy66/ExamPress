# ExamPress Security Specification

## Data Invariants
1. **UserProfile (`/users/{userId}`)**:
   - Contains private PII (`email`, `displayName`, `photoURL`).
   - Strictly readable and writable only by the owner (`request.auth.uid == userId`).
   - Writes require `request.auth.token.email_verified == true`.
   - `uid` must match `userId` and `createdAt` is immutable and equals `request.time` on creation.
2. **SavedAssessment (`/assessments/{assessmentId}`)**:
   - Owned by a single verified user (`ownerId == request.auth.uid`).
   - Strictly private to the owner for `get`, `list`, `create`, `update`, and `delete`.
   - `ownerId`, `id`, and `createdAt` are immutable after creation.
   - `assessmentType` must be one of `'CAT' | 'Exam' | 'Quiz'`.
   - Numeric bounds: `durationMinutes` in `[5, 600]`, `totalMarks` in `[1, 1000]`.
   - List bounds: `sections` between 1 and 15 items; `instructions` <= 25; `topicsCovered` <= 50; `sourceFileNames` <= 30.

## Adversarial Test Cases ("Dirty Dozen")
1. **Unauthenticated read/write**: Reject all reads and writes on `/users/*` and `/assessments/*` when `request.auth == null`.
2. **Cross-user profile read/write**: Reject user B reading or writing `/users/{userA}`.
3. **Unverified email write**: Reject user A writing profile or assessment if `email_verified == false`.
4. **UID spoofing on create**: Reject creating `/assessments/{id}` with `ownerId != request.auth.uid`.
5. **Owner hijacking on update**: Reject updating an existing `/assessments/{id}` to change `ownerId` or `id`.
6. **Timestamp forgery**: Reject creating with arbitrary `createdAt != request.time` or updating `createdAt`.
7. **Schema pollution / extra fields**: Reject injecting arbitrary fields like `isAdmin: true` or `role: "superadmin"` on create or update.
8. **Invalid ID path injection**: Reject document IDs shorter than 3 chars, longer than 128 chars, or containing special characters.
9. **Type confusion / out-of-range numbers**: Reject negative/zero `totalMarks` or `durationMinutes`, or invalid `assessmentType`.
10. **Oversized strings / DoS arrays**: Reject titles > 300 chars, summaries > 4000 chars, or > 15 sections.
11. **Unbounded collection listing**: Reject listing `/assessments` without `resource.data.ownerId == request.auth.uid` matching and deny listing `/users`.
12. **Cross-user delete**: Reject user B deleting user A's assessment.
