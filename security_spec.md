# Security Specification — Chase of Love Firestore Rules

## 1. Data Invariants
1. **Identity Ownership**: A `PlayerProfile` at `/players/{userId}`, a `LeaderboardEntry` at `/leaderboard/{entryId}`, and a `GameRun` at `/runs/{runId}` MUST always belong to the authenticated, email-verified user (`uid == request.auth.uid` and `userId == request.auth.uid` / `entryId == request.auth.uid`).
2. **No PII Exposure**: Player emails, phone numbers, and addresses are never persisted in Firestore.
3. **Strict Schema & Bounds**: Every document enforces exact allowed/required keys via `hasAll` + `hasOnly`, string `.size()` limits, integer range checks, and valid regex IDs (`^[a-zA-Z0-9_\\-]+$`).
4. **Temporal Integrity**: `createdAt` must equal `request.time` on `create` and remain immutable on `update`; `updatedAt` must equal `request.time` on both `create` and `update`.
5. **Monotonic Leaderboard Integrity**: Leaderboard updates cannot spoof another user's `uid`, inject ghost fields, or set `isPublic: false` to evade public query checks.
6. **Immutable Run History**: `GameRun` documents in `/runs/{runId}` are append-only (`create` and owner `read`/`list` only; `update` and `delete` denied).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Creating `/players/attacker1` with `request.auth == null`.
2. **Unverified Email Write**: Creating `/leaderboard/user1` with `email_verified == false`.
3. **UID Spoofing**: Authenticated `userA` writing `/players/userA` with `data.uid = "userB"`.
4. **Cross-User Profile Overwrite**: Authenticated `userA` updating `/players/userB`.
5. **Shadow / Ghost Field Injection**: Creating `/players/userA` with extra field `isAdmin: true`.
6. **Privilege / Role Escalation**: Updating `/players/userA` with `affectedKeys` containing `uid` or `role`.
7. **Timestamp Forgery**: Creating `/runs/run1` with backdated client `createdAt` != `request.time`.
8. **Immutable CreatedAt Tampering**: Updating `/players/userA` while modifying `createdAt`.
9. **Resource Poisoning (Oversized String)**: Writing `displayName` of 500 characters (`> 60`).
10. **ID Poisoning**: Creating `/runs/invalid$id/../hack` violating `^[a-zA-Z0-9_\\-]+$`.
11. **Negative / Overflow Score Poisoning**: Creating `/leaderboard/userA` with `highScore: -500` or `highScore: 999999999`.
12. **Unscoped Collection Scraping**: Listing `/players` or listing `/runs` without filtering `uid == request.auth.uid`.
