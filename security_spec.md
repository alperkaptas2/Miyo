# MİYO Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Ownership Isolation**: A `/users/{userId}` document may ONLY be read (`get`), created, updated, or deleted by the verified authenticated user whose `request.auth.uid == userId`. Collection listing (`list`) is completely forbidden (`allow list: if false;`).
2. **Identity Integrity & Immutability**: `uid` must strictly equal `request.auth.uid` on create and remain immutable (`incoming().uid == existing().uid`) on every update. `createdAt` must equal `request.time` on create and remain immutable on every update.
3. **Strict Schema Enforcement (Zero Ghost Fields)**: Every write to `/users/{userId}` must contain the exact 12 keys of `StudentProfile`, the exact 18 level keys (`"1"`..`"18"`), and the exact 18 category keys (including separate `scales` and `modes`). No extra shadow fields (`role`, `isAdmin`, `isVerified`, etc.) are ever permitted.
4. **Profile Name & Progress Bounds**:
   - `profileName` is a string between `2` and `40` characters.
   - `unlockedLevel` is an integer between `1` and `18`.
   - `totalAnswered >= 0`, `0 <= totalCorrect <= totalAnswered`.
   - `lastActiveDate` matches `^$|^\d{4}-\d{2}-\d{2}$` with `size() <= 16`.
   - Every level entry validates exact keys (`practicedCount`, `practiceCorrect`, `examAttempts`, `bestExamScore`, `examPassed`) and bounded integers/booleans.
   - Every category entry validates exact keys (`attempts`, `correct`) with `0 <= correct <= attempts`.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on both create and update.
6. **Verified Auth & Path Hardening**: All operations require `request.auth != null && request.auth.token.email_verified == true` and `isValidId(userId)`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Read/Write**: `GET /users/user_a` or `SET /users/user_a` with `request.auth == null`.
2. **Unverified Email Spoof**: `SET /users/user_a` with `auth.uid == "user_a"` but `auth.token.email_verified == false`.
3. **Cross-User Read (PII/Progress Leak)**: `GET /users/user_b` while signed in as `user_a`.
4. **Collection Scraping (`list`)**: `LIST /users` while signed in as `user_a`.
5. **Identity Spoofing on Create**: `CREATE /users/user_a` with `{ "uid": "user_b", ... }`.
6. **Shadow Field Injection (Ghost Field)**: `CREATE /users/user_a` with valid fields plus `{ "isAdmin": true }`.
7. **ID Poisoning**: `CREATE /users/bad$id!!with..invalid..chars` (fails `isValidId`).
8. **Oversized Profile Name (DoW / Resource Poisoning)**: `UPDATE /users/user_a` with `{ "profileName": "<200-char string>" }`.
9. **Out-of-Range Level Tampering**: `UPDATE /users/user_a` with `{ "unlockedLevel": 99 }`.
10. **Impossible Accuracy Tampering**: `UPDATE /users/user_a` with `{ "totalAnswered": 5, "totalCorrect": 50 }`.
11. **Immutable Field Mutation**: `UPDATE /users/user_a` attempting to change `createdAt` or `uid`.
12. **Client-Forged Timestamp**: `UPDATE /users/user_a` passing a client Date instead of `serverTimestamp()` (`updatedAt != request.time`).
