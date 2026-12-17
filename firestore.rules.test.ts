/**
 * Security Rules Verification Suite (TDD Specification)
 * Describes allow/deny assertions for ExamPress Firestore rules.
 */
export interface RuleTestCase {
  name: string;
  actor: "unauthenticated" | "owner_verified" | "owner_unverified" | "other_user";
  operation: "get" | "list" | "create" | "update" | "delete";
  path: string;
  expected: "ALLOW" | "DENY";
  reason: string;
}

export const SECURITY_TEST_CASES: RuleTestCase[] = [
  {
    name: "Unauthenticated user cannot read any assessment",
    actor: "unauthenticated",
    operation: "get",
    path: "/assessments/exam_001",
    expected: "DENY",
    reason: "Authentication required for all private academic resources.",
  },
  {
    name: "Unauthenticated user cannot list users",
    actor: "unauthenticated",
    operation: "list",
    path: "/users",
    expected: "DENY",
    reason: "User PII collection must never be enumerable.",
  },
  {
    name: "Verified owner can create their own profile",
    actor: "owner_verified",
    operation: "create",
    path: "/users/user_abc",
    expected: "ALLOW",
    reason: "UID matches document ID, email is verified, server timestamps match.",
  },
  {
    name: "Unverified user cannot create profile",
    actor: "owner_unverified",
    operation: "create",
    path: "/users/user_abc",
    expected: "DENY",
    reason: "Email verification is required for writes.",
  },
  {
    name: "Other user cannot read owner profile",
    actor: "other_user",
    operation: "get",
    path: "/users/user_abc",
    expected: "DENY",
    reason: "Profile holds private PII (email) restricted to owner.",
  },
  {
    name: "Verified owner can create valid assessment",
    actor: "owner_verified",
    operation: "create",
    path: "/assessments/asm_12345",
    expected: "ALLOW",
    reason: "All schema constraints, ownerId, and server timestamps satisfied.",
  },
  {
    name: "Owner cannot spoof ownerId on assessment creation",
    actor: "owner_verified",
    operation: "create",
    path: "/assessments/asm_12345",
    expected: "DENY",
    reason: "ownerId must equal request.auth.uid.",
  },
  {
    name: "Owner cannot inject unknown fields such as isAdmin",
    actor: "owner_verified",
    operation: "update",
    path: "/assessments/asm_12345",
    expected: "DENY",
    reason: "keys().hasOnly and affectedKeys().hasOnly prevent schema pollution.",
  },
  {
    name: "Owner cannot mutate createdAt or ownerId",
    actor: "owner_verified",
    operation: "update",
    path: "/assessments/asm_12345",
    expected: "DENY",
    reason: "Immutable fields cannot change after creation.",
  },
  {
    name: "Other user cannot read, update, or delete owner assessment",
    actor: "other_user",
    operation: "delete",
    path: "/assessments/asm_12345",
    expected: "DENY",
    reason: "Only verified owner can modify or delete their saved assessment.",
  },
];
