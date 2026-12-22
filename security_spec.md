# Security Specification — THE STARK FILES

## 1. Data Invariants
1. Every document in `documents`, `timelineEvents`, `contradictions`, `activities`, `chatMessages`, and `reports` MUST belong to `request.auth.uid` via `ownerId`.
2. Users can only read, create, update, or delete their own records, and only when authenticated with a verified email (`request.auth.token.email_verified == true`).
3. Private user profiles in `/users/{userId}` are strictly restricted to the owning user (`userId == request.auth.uid`) to isolate PII (`email`).
4. `ownerId` and `createdAt` are immutable after document creation.
5. `createdAt` and `updatedAt` timestamps must match `request.time` on creation/update.
6. Document IDs must match `^[a-zA-Z0-9_-]+$` and stay within `<= 128` characters.
7. Every string field is bounded by strict `size()` limits matching `firebase-blueprint.json`.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read on `/documents/doc1` -> `PERMISSION_DENIED`
2. Unverified email user creating `/documents/doc1` -> `PERMISSION_DENIED`
3. User A creating `/documents/doc1` with `ownerId: "userB"` -> `PERMISSION_DENIED`
4. User A updating `/documents/doc1` owned by User B -> `PERMISSION_DENIED`
5. User A listing `/documents` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`
6. User A reading `/users/userB` PII -> `PERMISSION_DENIED`
7. Shadow field `isAdmin: true` injected in `/users/userA` create -> `PERMISSION_DENIED`
8. Oversized document ID (`> 128` chars or invalid characters `../`) -> `PERMISSION_DENIED`
9. Client-spoofed `createdAt` not matching `request.time` -> `PERMISSION_DENIED`
10. Mutating `ownerId` or `createdAt` on `/contradictions/c1` update -> `PERMISSION_DENIED`
11. Invalid `verificationStatus` enum on `/contradictions/c1` update -> `PERMISSION_DENIED`
12. Creating `/timelineEvents/e1` referencing a non-existent `documentId` -> `PERMISSION_DENIED`
