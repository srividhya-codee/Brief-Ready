# BriefReady Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner-Only Profile & PII Isolation**: A `/users/{userId}` document (which contains `email`) may only be read, created, or updated by `request.auth.uid == userId` with `email_verified == true`. A user's `role` (`client` or `freelancer`) is immutable after creation.
2. **Strict Project Membership**: A `/projects/{projectId}` document may only be read by UIDs in `memberUids`, or via `get`/`list` by the exact verified `invitedEmail` owner before joining. Non-members can never list or read projects.
3. **Subcollection Master Gate**: Every read or write to `items`, `analyses`, and `auditLogs` requires fetching the parent `/projects/{projectId}` document and confirming `request.auth.uid in project.memberUids`.
4. **Independent Dual Approvals**: On `/projects/{projectId}/items/{itemId}`, only `project.clientUid` may update `clientApproval`, and only `project.freelancerUid` may update `freelancerApproval`. Neither role can change the other party's approval field.
5. **Approval Reset on Edit**: Whenever any content or status field on a `RequirementItem` is modified (`text`, `exactSourceQuote`, `quoteVerified`, `quoteStartIndex`, `quoteEndIndex`, `reason`, `triggeringDetail`, `status`), BOTH `clientApproval` and `freelancerApproval` MUST be reset to `'pending'`.
6. **Quote & AI Confirmation Guard**: On item create or edit, if `quoteVerified == false` OR `source == 'AI suggested'`, `status` cannot be `'Confirmed'`. On item create, both `clientApproval` and `freelancerApproval` must start as `'pending'`.
7. **Immutable Records**: `analyses` and `auditLogs` are strictly append-only (`allow update, delete: if false;`).
8. **Strict Temporal Integrity & No Shadow Fields**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All creates enforce `keys().hasAll(...) && keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Role Escalation**: User updates `/users/{uid}` changing `role` from `'client'` to `'freelancer'`. -> `PERMISSION_DENIED`
2. **PII Read**: Signed-in user B calls `get('/users/userA')` to read user A's email. -> `PERMISSION_DENIED`
3. **Unauthenticated Read**: Anonymous caller lists `/projects`. -> `PERMISSION_DENIED`
4. **Cross-Project Sneak**: Non-member reads `/projects/proj1/items/item1`. -> `PERMISSION_DENIED`
5. **Approval Spoofing (Client)**: Client updates `item1` setting `freelancerApproval: 'approved'`. -> `PERMISSION_DENIED`
6. **Approval Spoofing (Freelancer)**: Freelancer updates `item1` setting `clientApproval: 'approved'`. -> `PERMISSION_DENIED`
7. **Edit Without Reset**: Member updates `item1.text` while keeping `clientApproval: 'approved'`. -> `PERMISSION_DENIED`
8. **Unverified Confirmed Item**: Member creates `item` with `quoteVerified: false` and `status: 'Confirmed'`. -> `PERMISSION_DENIED`
9. **AI Auto-Confirmed Item**: Member creates `item` with `source: 'AI suggested'` and `status: 'Confirmed'`. -> `PERMISSION_DENIED`
10. **Shadow Field Injection**: Member creates `item` with extra ghost field `isAdminApproved: true`. -> `PERMISSION_DENIED`
11. **Audit Log Tampering**: Member attempts to update or delete `/projects/proj1/auditLogs/log1`. -> `PERMISSION_DENIED`
12. **Timestamp Forgery / Oversized ID**: Member creates project with backdated `createdAt` or document ID > 128 chars. -> `PERMISSION_DENIED`
