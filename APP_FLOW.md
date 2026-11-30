# Application Flow

## 1. Purpose

Describe the simple user flows for creating a PassNote room and joining it from another device. Journey IDs match `PRD.md`.

## 2. Main journeys

### J-01 — Create and share text

- **Actor:** Room creator
- **Entry point:** PassNote home page
- **Steps:**
  1. Select **Create room**.
  2. The server creates a room and returns its unique code and expiration time.
  3. The creator enters or pastes text and shares the code.
- **Success outcome:** The creator sees the shared text and can edit it.
- **Failure and recovery:** If room creation fails, show an error and let the user retry. If the room expires, explain that it has expired and offer to create another.

### J-02 — Join and collaborate

- **Actor:** Room participant
- **Entry point:** PassNote home page
- **Steps:**
  1. Enter a room code and select **Join room**.
  2. The server checks the code and expiration time.
  3. If the room is valid, show its latest text and connect the device to its live updates.
  4. Edit the text; connected devices see the latest update.
- **Success outcome:** Devices in the room share the same current text.
- **Failure and recovery:** Show a clear message for an unknown or expired code and allow the user to try another code. On reconnect, reload the latest saved text. If simultaneous edits occur, the last update processed by the server wins.

## 3. Screen and route inventory

| Screen | Purpose | Access |
| --- | --- | --- |
| Home | Create a room or enter a room code. | Anyone |
| Room | View and edit shared text and see the room code and expiration. | Anyone with a valid room code |

## 4. Shared states and rules

- Show a loading state while creating or joining a room.
- Keep a room unavailable after its expiration time, even if database cleanup has not run yet.
- When a room expires, notify connected users and stop accepting edits.
- If the connection drops, indicate that updates are paused. On reconnect, fetch the latest saved text from the server.
- Edits are shared with other connected devices through Socket.IO. The editing device can update its own view immediately.
