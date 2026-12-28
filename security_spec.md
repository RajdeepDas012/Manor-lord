# Security Specification — Aldervale Manor Cloud Saves

## 1. Data Invariants
1. Every `/users/{userId}` document is private PII and may only be read, created, or updated by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. A `/users/{userId}/saves/{saveId}` document cannot exist without its parent `/users/{userId}` document (Master Gate check via `exists()`).
3. `ownerId` and `uid` fields must always match `request.auth.uid` on create and remain immutable on update.
4. `slotId` must match the `{saveId}` path variable and remain immutable on update.
5. `createdAt` and `updatedAt` must always equal `request.time`; `createdAt` is immutable on update.
6. All string lengths, array sizes (`villagers <= 200`, `buildings <= 80`, `plots <= 80`, `chronicle <= 60`, `loans <= 20`, `raiders <= 40`), and path IDs (`^[a-zA-Z0-9_\-]+$`, `<= 128` / `<= 64`) are strictly bounded.
7. Only allowlisted keys are permitted on create (`hasAll` + `hasOnly`) and on update (`affectedKeys().hasOnly(...)`).
8. Unauthenticated requests, unverified email tokens, and cross-user reads/writes/lists are denied everywhere.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-user profile read**: User B requests `GET /users/userA` -> `PERMISSION_DENIED`.
2. **Cross-user save write**: User B attempts `CREATE /users/userA/saves/slot-1` with `ownerId: 'userB'` -> `PERMISSION_DENIED`.
3. **Owner spoofing**: User A attempts `CREATE /users/userA/saves/slot-1` with `ownerId: 'userB'` -> `PERMISSION_DENIED`.
4. **Unverified email spoof**: Token has `email_verified: false` attempting `CREATE /users/userA` -> `PERMISSION_DENIED`.
5. **Orphaned save write**: User A attempts `CREATE /users/userA/saves/slot-1` before `/users/userA` exists -> `PERMISSION_DENIED`.
6. **Shadow field injection on create**: Adding `isAdmin: true` to `/users/userA` -> `PERMISSION_DENIED`.
7. **Shadow field injection on update**: Updating `/users/userA/saves/slot-1` with extra key `hacked: true` -> `PERMISSION_DENIED`.
8. **ID poisoning**: Creating `/users/userA/saves/bad$id!...` or 200-char ID -> `PERMISSION_DENIED`.
9. **Client timestamp forgery**: Sending `updatedAt: new Date(2099, 0, 1)` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable field mutation**: Updating `createdAt`, `slotId`, or `ownerId` on an existing save -> `PERMISSION_DENIED`.
11. **Value poisoning / oversized arrays**: Updating `world.villagers` with 250 elements or `label` with 200-char string -> `PERMISSION_DENIED`.
12. **Blanket collection list**: User B attempting `LIST /users` or `LIST /users/userA/saves` -> `PERMISSION_DENIED`.
