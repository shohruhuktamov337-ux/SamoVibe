# Security Specification — Koinot Sadosi Firestore Rules (Full Feature Suite + Admin RBAC)

## 1. Data Invariants

1. **Strict Ownership, PII Isolation & Admin RBAC**:
   - Every document under `/users/{userId}`, `/users/{userId}/favorites/{favoriteId}`, and `/users/{userId}/playlists/{playlistId}` is strictly private to `isOwner(userId)` OR `isAdmin()`.
   - `isAdmin()` requires `request.auth != null && request.auth.token.email_verified == true` AND (`request.auth.token.email in ['shohruhuktamov337@gmail.com', 'nigina04072012@gmail.com']` OR `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`).
   - Unverified email spoofing (matching admin email with `email_verified: false`) MUST ALWAYS be denied.
   - `/admins/{adminId}` is strictly locked against all client writes (`allow create, update, delete: if false`).
2. **Master Gate Relational Integrity**:
   - `/users/{userId}/favorites/{favoriteId}` and `/users/{userId}/playlists/{playlistId}` require `exists(/databases/$(database)/documents/users/$(userId))`.
   - `/activity/{eventId}` and `/rooms/{roomId}` creation require `exists(/databases/$(database)/documents/users/$(request.auth.uid))`.
   - `/rooms/{roomId}/reactions/{reactionId}` and `/rooms/{roomId}/messages/{messageId}` read/create require `exists(/databases/$(database)/documents/rooms/$(roomId))`.
3. **Listening Rooms, Live Chat & Broadcast Announcements Access Control**:
   - `/rooms/{roomId}`: `get` allowed to signed-in users who know `roomId`; `list` restricted to `isAdmin()` (no public room directory scraping). Only the verified host (`existing().hostUid == request.auth.uid`) or `isAdmin()` may update or delete the room.
   - `/rooms/{roomId}/reactions/{reactionId}`: `get` and `list` allowed to signed-in users when the parent room exists; `create` allowed to verified users with `userId == request.auth.uid`, valid emoji (`✨ | 🔥 | 💜 | 🪐 | 🎵`), and `createdAt == request.time`. Immutable (`allow update: if false`).
   - `/rooms/{roomId}/messages/{messageId}`: `get` and `list` allowed to signed-in users when the parent room exists; `create` allowed to verified users with `id == messageId`, `roomId == roomId`, `userId == request.auth.uid`, `displayName` (`1..60`), `avatarAccent` (`somoni | oltin | aurora | alvon`), `text` (`1..280`), and `createdAt == request.time`. `update` strictly restricted to verified users mutating ONLY the `reactions` map (max 5 allowed emoji keys: `❤️ | 🔥 | 😂 | 👍 | ✨`), keeping message text and sender completely immutable; `delete` restricted to `isAdmin()`.
   - `/announcements/{announcementId}`: `get` and `list` allowed when `existing().active == true || isAdmin()`; `create`, `update`, and `delete` strictly restricted to `isAdmin()`.
4. **Schema, Array Guards & Temporal Integrity (Validation Synchronicity with `firebase-blueprint.json`)**:
   - All IDs match `^[a-zA-Z0-9_\-]+$` (`1..128`).
   - `UserPlaylist.tracks`: `is list && size() <= 25 && (size() == 0 || tracks[0] is map)`.
   - `ActivityEvent.actionType` allows `'sign_in' | 'play_track' | 'search_song' | 'toggle_mic' | 'add_favorite' | 'change_language' | 'change_view' | 'create_playlist' | 'join_room' | 'audio_fx'`.
   - `createdAt == request.time` on create; `updatedAt == request.time` on create/update; `id`, `uid`, `ownerId`, `hostUid`, and `createdAt` immutable after creation.
5. **Action-Based Updates & Zero Shadow Fields**:
   - Every create checks `hasAll([...]) && hasOnly([...])`.
   - Every update validates the full entity blueprint first, then restricts mutated keys via `affectedKeys().hasOnly([...])` (with `|| isAdmin()` where appropriate).
6. **Exclusive Visibility Shield for `shohruhuktamov337@gmail.com` (Visible ONLY to `nigina04072012@gmail.com`)**:
   - `shohruhuktamov337@gmail.com` retains full admin privileges (`isAdmin()`), and its live activity, listening telemetry, profile, favorites, playlists, hosted rooms, and chat messages are recorded normally.
   - `isStealthObserver()` (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'nigina04072012@gmail.com'`) is the ONLY admin identity allowed to view, list, or moderate `shohruhuktamov337@gmail.com`'s profile, favorites, playlists, activity events, stealth rooms, and stealth chat messages.
   - `/users/{userId}`: `get`, `update`, and `delete` allow owner OR `isStealthObserver()` OR (`isAdmin()` when `email != 'shohruhuktamov337@gmail.com'`); `list` allows `isStealthObserver()` OR (`isAdmin() && resource.data.email != 'shohruhuktamov337@gmail.com'`).
   - `/users/{userId}/favorites` & `/users/{userId}/playlists`: admin access for `shohruhuktamov337@gmail.com` is restricted strictly to `isStealthObserver()`.
   - `/activity/{eventId}`: `create` allowed for verified users (including `shohruhuktamov337@gmail.com`); `read`/`list`/`delete` for `shohruhuktamov337@gmail.com`'s events are allowed for `isStealthObserver()` (and owner read on own doc), while all other admins strictly enforce `resource.data.userEmail != 'shohruhuktamov337@gmail.com'`.
   - `/rooms/{roomId}` & `/rooms/{roomId}/messages/{messageId}`: immutable `stealth` boolean enforced on `create` to equal `isStealthAccount()`; `/rooms` `allow list` allows `isStealthObserver()` OR (`isAdmin() && resource.data.stealth == false`); non-observer admin chat queries strictly filter `where('stealth', '==', false)`.

## 2. Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Profile Create**: User `uid_A` creates `/users/uid_A` with `{ uid: "uid_B", ... }`.
2. **Email Spoofing Attack (Admin / Observer Impersonation)**: User with admin or observer email (`nigina04072012@gmail.com`) and `email_verified: false` attempts to `list` `/users`, `/activity`, `/rooms`, or publish `/announcements`.
3. **Non-Admin User Directory & Room Scraping**: Verified non-admin user `uid_B` attempts `get` on `/users/uid_A`, `list` on `/users`, or `list` on `/rooms`.
4. **Privilege Escalation on `/admins` or `/announcements`**: Verified non-admin user `uid_A` attempts `create` on `/admins/uid_A` or `/announcements/ann_1`.
5. **Shadow Field Injection on Profile / Playlist / Room**: Adding unapproved fields (`isAdmin`, `role`, etc.) on create or update.
6. **Immutable Field Tampering**: Changing `createdAt`, `uid`, `ownerId`, `hostUid`, or `stealth` on update.
7. **Client-Forged Timestamp**: Supplying a past timestamp instead of `request.time`.
8. **Value Poisoning**: Invalid `actionType`, `language`, `tone`, `emoji`, or `planetIndex > 6`.
9. **Oversized Array / Invalid Element**: Playlist with `tracks.size() > 25` or non-map element in `tracks`.
10. **Host Hijacking on Listening Room**: Non-host `uid_B` attempts to `update` or `delete` room hosted by `uid_A`.
11. **Orphaned Write (Master Gate Bypass)**: Writing `/favorites`, `/playlists`, `/activity`, or `/rooms/{id}/reactions` when parent doc does not exist.
12. **Inactive Announcement Leakage**: Non-admin attempting `get` or `list` on an announcement where `active == false`.
13. **Stealth Account Leakage to Non-Observer Admins**: Any admin other than verified `nigina04072012@gmail.com` (including `/admins/{uid}` admins or spoofed `nigina04072012@gmail.com` with `email_verified: false`) attempting `get`/`list`/`update`/`delete` on `shohruhuktamov337@gmail.com`'s profile, activity, or stealth rooms.
14. **Stealth Flag Spoofing**: Non-stealth user creating a room or chat message with `stealth: true`, or stealth user creating a room or chat message with `stealth: false`, or non-observer admin flipping `stealth` on update.
