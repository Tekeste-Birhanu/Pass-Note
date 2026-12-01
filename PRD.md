# Product Requirements Document

## 1. Overview

- **Product:** PassNote
- **Summary:** A temporary text-sharing app. Users create a room, share its code, and see the same text update live on their devices.
- **Target users:** People who want to move text between their own devices or share it with someone else without an account.
- **Problem:** Moving text between devices often requires signing in, sending a message, or using a service that keeps content longer than needed. PassNote provides a quick, temporary shared room.

## 2. Goals and scope

- **Goals:** Let users create a room, join it with a code, and share text that stays synchronized in real time until the room expires.
- **In-scope features:**
  - Create a temporary room with a unique room code.
  - Join a room using its code without creating an account.
  - View and edit shared text on multiple connected devices.
  - See text changes appear on other devices in real time.
  - Expire rooms and remove their stored content.
- **Out of scope:** User accounts, room passwords, file sharing, edit history, and advanced conflict resolution.
- **Constraints:** The MVP is a small full-stack app and a learning project for Docker. It uses PostgreSQL for room storage and Socket.IO for live synchronization.

## 3. User journeys

- **J-01 — Create and share text:** A user opens PassNote, creates a room, enters or pastes text, and shares the room code so another device can join.
- **J-02 — Join and collaborate:** A user enters a room code on another device, sees the current text, and can edit it while connected devices receive updates.

## 4. Functional requirements

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| F-01 | Create a room | A user can create a room without an account. The server returns a unique room code and an expiration time. |
| F-02 | Join a room | A user can enter a valid room code and see the room's current text. Unknown or expired rooms are rejected with a clear message. |
| F-03 | Edit shared text | A user in a room can enter or change its text. The latest saved text is available to all devices in that room. |
| F-04 | Synchronize changes | When one device changes the text, other connected devices in the room see the update in real time. |
| F-05 | Reconnect to a room | When a device reconnects, it receives the latest text saved for that room, provided the room has not expired. |
| F-06 | Expire rooms | The server rejects access to a room after its expiration time. Expired room data is deleted from PostgreSQL. |
| F-07 | Copy shared text | A user can copy the current shared text to the clipboard with one click. |

- **Business rules:**
  - Room codes are generated using cryptographically secure randomness and must be unique.
  - The server checks the room's expiration time when creating or joining a room and when handling room updates. Database cleanup timing does not determine whether a room is still usable.
  - Socket.IO rooms are used to send text updates to connected devices sharing a room code. The sender does not need to receive its own update if its interface already shows the change.
  - If edits happen at nearly the same time, the latest update processed by the server wins.
  - Expired rooms are removed by a scheduled cleanup task. Connected clients are notified that the room expired or disconnected when it expires.

## 5. Technical approach

- **Frontend:** Web interface for creating and joining rooms and editing shared text.
- **Backend:** Application server for room creation, validation, persistence, expiration, and Socket.IO events.
- **Database:** PostgreSQL stores room codes, text, creation time, and expiration time. A unique constraint protects room-code uniqueness.
- **Real-time updates:** Socket.IO broadcasts room changes and restores the latest saved text after reconnect.
- **Docker learning goals:** Use Dockerfiles for the frontend and backend, Docker Compose, PostgreSQL with a persistent volume, container networking, environment variables, health checks, service dependencies, and multi-stage builds.

## 6. Definition of ready

- [x] The problem, target users, and MVP scope are clear.
- [x] Requirements have observable acceptance criteria.
- [x] Room code, expiration, synchronization, reconnect, and conflict rules are defined.
- [x] PostgreSQL and Socket.IO are selected for the MVP.
- [x] Optional features and advanced conflict handling are deferred.
