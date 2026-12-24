# Gust & Glide Firebase Auth & Firestore Security Specification

## Data Invariants
1. Every document in `/users/{userId}` and `/users/{userId}/private/{docId}` belongs strictly to the authenticated user (`request.auth.uid == userId`).
2. Read, create, and update operations strictly require `request.auth.token.email_verified == true`.
3. Email PII is isolated under `/users/{userId}/private/info` and passwords are never stored in Firestore.
4. All creates and updates enforce exact `hasAll` + `hasOnly` allowlists, string length limits, integer bounds, valid regex IDs (`^[a-zA-Z0-9_\-]+$`), immutable `uid` and `createdAt`, and server-enforced `request.time` timestamps.
5. Collection `list` queries are disabled (`allow list: if false`) so users cannot enumerate accounts.
6. Users can delete only their own `/users/{userId}` and `/users/{userId}/private/info` documents during confirmed account deletion.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated write to `/users/uidA` -> `PERMISSION_DENIED`.
2. Signed-in user `uidA` attempting to read or write `/users/uidB` -> `PERMISSION_DENIED`.
3. Unverified email user (`email_verified == false`) attempting to create/update `/users/uidA` -> `PERMISSION_DENIED`.
4. UID spoofing (`uid: "uidB"` inside `/users/uidA`) -> `PERMISSION_DENIED`.
5. Shadow field injection (`passwordHash: "abc"` or `isAdmin: true`) -> `PERMISSION_DENIED`.
6. Oversized `displayName` (`> 64` chars) or `photoURL` (`> 512` chars) -> `PERMISSION_DENIED`.
7. Non-HTTPS `photoURL` scheme (e.g., `javascript:alert(1)`) -> `PERMISSION_DENIED`.
8. Invalid path variable ID (`../bad`) -> `PERMISSION_DENIED`.
9. Negative or overflow stats (`bestScore: -5`, `totalCoins: 999999999`) -> `PERMISSION_DENIED`.
10. Backdated client timestamp on `createdAt` or `updatedAt` -> `PERMISSION_DENIED`.
11. Mutating immutable `createdAt` or `uid` on update -> `PERMISSION_DENIED`.
12. `list` query on `/users` or `/users/uidB/private` -> `PERMISSION_DENIED`.
