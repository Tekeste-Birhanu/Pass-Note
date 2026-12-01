# Learning Socket.IO with PassNote

This guide explains how real-time updates work in PassNote and where to find each part in the code. It assumes basic JavaScript and React knowledge, but no previous Socket.IO experience.

## The goal

If two devices join the same PassNote room, both should see the same text. When one device edits it:

1. The editing browser shows its change immediately.
2. The browser sends the new text to the server.
3. The server checks the room, saves the text in PostgreSQL, and sends the update to the other connected devices.

Socket.IO carries events between the browser and server. PostgreSQL keeps the room state so it can be restored after a refresh, reconnect, or server restart.

## What Socket.IO is

Socket.IO is a library for two-way communication between a client and a server. Instead of repeatedly asking “has anything changed?”, each side can send named events when something happens.

Socket.IO is not the same thing as using the browser’s raw WebSocket API. It provides features such as reconnection, acknowledgements, and room-based broadcasting. It can use WebSocket transport and can fall back to HTTP long-polling when needed. The application talks through Socket.IO events either way.

```text
Browser (socket.io-client)  <---- Socket.IO events ---->  Express server (socket.io)
                                                               |
                                                               +---- PostgreSQL
```

PassNote creates the Socket.IO server on the same HTTP server as Express in `server/src/index.ts`. The client creates a connection in `client/src/hooks/useRoom.ts`.

## Events are named messages

An event has a name and may carry data. For example:

```ts
socket.emit("room:update", { code, text }, acknowledge);
```

This sends the event named `room:update`, along with a room code, the edited text, and a callback to receive the server’s answer.

The receiving side listens for the same name:

```ts
socket.on("room:update", (payload, acknowledge) => {
  // Validate and handle the requested update.
});
```

Event names are part of the client/server contract. PassNote defines their TypeScript shapes in `client/src/types/room.ts` and corresponding types on the server in `server/src/index.ts`.

## PassNote’s event catalog

| Event | Direction | Purpose |
| --- | --- | --- |
| `room:join` | Client → server | Ask to join a room using its code. The server responds with the latest room state or an error. |
| `room:update` | Client → server | Submit edited text for saving. The server acknowledges success or rejection. |
| `room:text` | Server → other clients in the room | Tell the other connected devices that saved text changed. |
| `room:expired` | Server → clients in the room | Tell connected devices the room expired, then disconnect them. |

The names use a `room:` prefix to make these events easy to recognize as PassNote room operations. Socket.IO also has reserved lifecycle events such as `connect` and `disconnect`; application event names should not reuse those.

## Socket.IO rooms

A Socket.IO **room** is a server-side group of connected sockets. It lets the server send an event to only the clients interested in that group. It is separate from a PassNote database room, though PassNote uses the room code as the Socket.IO group name.

When the server accepts `room:join`, it runs:

```ts
await socket.join(room.code);
socket.data.roomCode = room.code;
```

The connected socket is now a member of that code’s group. A later edit can be sent to everyone else in that group:

```ts
socket.to(roomCode).emit("room:text", { text });
```

`socket.to(roomCode)` broadcasts to the other sockets in the group, excluding the socket that sent the edit. The sender already updates its own React state immediately, so it does not need a duplicate copy of its own event.

Room membership exists on the Socket.IO server; the browser does not manage the membership list. The server must check the code and room expiration before joining a socket. See the [Socket.IO rooms guide](https://socket.io/docs/v4/rooms/).

## The create-and-join flow

### Creating a room

Room creation starts as an ordinary HTTP request, not a Socket.IO event:

1. `App.tsx` calls `createRoom()` from `client/src/lib/api.ts`.
2. The browser sends `POST /api/rooms` to Express.
3. `server/src/index.ts` generates a secure code, saves a room in PostgreSQL, and returns its code and expiration time.
4. `App.tsx` shows `RoomScreen` with that code.
5. `useRoom.ts` opens a Socket.IO connection and asks to join the new room.

Separating room creation from live events keeps the responsibilities clear: HTTP creates the durable database record, and Socket.IO connects devices to its live updates.

### Joining a room

When a device opens a room, `useRoom.ts` emits `room:join` with the code. The server:

1. Normalizes and validates the code.
2. Looks up the matching PostgreSQL row and checks `expiresAt`.
3. Rejects an unknown or expired room.
4. Adds the socket to the Socket.IO group for that code.
5. Acknowledges with the latest saved text and expiration time.

The acknowledgement is a response to one specific request. That is why `room:join` uses a callback instead of a separate broadcast event. See [Socket.IO acknowledgements](https://socket.io/docs/v4/emitting-events/#acknowledgements).

## Editing text, step by step

Suppose a user types `Hello` in the text area:

1. `RoomScreen` calls `updateText()` from the `useRoom` hook.
2. The hook updates local React state immediately, so typing feels responsive.
3. A short 250 ms debounce waits for the user to pause typing. This avoids sending a database write for every individual keystroke.
4. The client emits `room:update` with the code and complete text.
5. The server checks that this socket joined that same room, that the text is valid, and that the room has not expired.
6. The server saves the new text in PostgreSQL.
7. The server acknowledges the sender that the save succeeded.
8. The server emits `room:text` to the other sockets in that Socket.IO room.
9. The other devices update their local React state when they receive `room:text`.

The database save happens before the broadcast. That means a device can fetch the same latest text later, even if it was disconnected when the broadcast happened.

## Acknowledgements: request and response

An acknowledgement callback lets the sender know whether the server handled an event. In PassNote, the client waits for a response to both `room:join` and `room:update`.

The TypeScript response type makes the possible outcomes explicit:

```ts
type UpdateRoomResponse =
  | { ok: true }
  | { ok: false; error: "INVALID_TEXT" | "ROOM_EXPIRED" | "NOT_IN_ROOM" };
```

This is useful for operations that can fail. The UI can show “Saved” after success, or return to the home screen if the room expired. An acknowledgement confirms the server handled the request; it is not the same as broadcasting an update to all clients.

For networks that may hang, Socket.IO also supports acknowledgement timeouts. PassNote does not currently set one, so adding a timeout and a clearer connection error is a possible future improvement.

## Reconnects and the source of truth

Connections can drop when a device changes Wi-Fi, sleeps, or loses signal. Socket.IO automatically tries to reconnect by default. Its `connect` event fires on the first connection and on later reconnections. See the [client Socket API](https://socket.io/docs/v4/client-socket-instance/).

Every time `useRoom.ts` receives `connect`, it emits `room:join` again. The server validates the room again and returns the latest text from PostgreSQL. The browser then rejoins the Socket.IO group and refreshes its local state.

This matters because Socket.IO does not keep an unlimited history of events for disconnected clients. If a device misses a `room:text` event, it can still recover by requesting the current room state from the database. The [Socket.IO disconnection guide](https://socket.io/docs/v4/tutorial/handling-disconnections/) explains why applications need this state-recovery step.

In PassNote:

- **PostgreSQL is the durable source of truth** for room text and expiration.
- **React state is a local view** used to render the current page.
- **Socket.IO rooms are temporary delivery groups** for connected devices.
- A refresh creates a new connection, which joins again and fetches current state.

## Concurrent edits

For this MVP, the latest update processed by the server wins. The server queues updates for the same room so database writes are applied in order. It saves each accepted update and broadcasts it to the other devices.

This is a simple conflict rule, not a collaborative editing algorithm. If two users type at once, one update can replace the other’s text. Features such as character-level merging or edit history are out of scope for now.

## Expiration

Socket.IO room membership does not expire automatically when a PostgreSQL row expires. PassNote handles both sides:

- The server checks `expiresAt` before joining or saving an edit.
- A background cleanup runs every 15 seconds and deletes expired room rows.
- When cleanup deletes a room, the server emits `room:expired` to its Socket.IO group and disconnects those clients.

The scheduled cleanup removes stored data; the backend expiration check is what prevents an expired room from being used during the time before cleanup runs.

## Security: an event is a request, not permission

The browser can send arbitrary event payloads. The server must not trust a room code or text just because it came through Socket.IO.

PassNote checks that:

- The code has the expected format and the room exists.
- The room has not expired.
- A socket is a member of the room it wants to update.
- Text is a string and stays within the configured size limit.

These checks belong on the server. UI validation helps people use the app, but it does not protect the server or database.

## Where the code lives

| File | Socket.IO responsibility |
| --- | --- |
| `client/src/hooks/useRoom.ts` | Connects, joins on connect/reconnect, listens for text and expiration events, and sends edits. |
| `client/src/types/room.ts` | Defines client-side room and event payload types. |
| `client/src/components/RoomScreen.tsx` | Displays connection/save state and passes text changes to the hook. |
| `server/src/index.ts` | Creates the Socket.IO server, validates events, manages groups, persists edits, and handles expiration. |
| `server/src/prisma.ts` | Creates the Prisma client used to read and write PostgreSQL. |

## Try the flow yourself

With PassNote running in Docker:

1. Open the app in two browser windows.
2. Create a room in one window and join it in the other with the code.
3. Type in one window and watch the other update.
4. Refresh one window. It reconnects, rejoins, and loads the saved text.
5. Check the server startup and error output with `docker compose logs -f server`. PassNote does not log every text event, which avoids printing users' shared text into container logs.

## What comes later

The current Socket.IO setup uses one server process and its in-memory room adapter. If PassNote later runs multiple backend replicas, each process would otherwise know only about its own sockets and rooms. A shared Socket.IO adapter, commonly backed by a message broker such as Redis, would then be needed to broadcast across processes. That is unnecessary for the current local MVP.

Other useful future exercises are adding acknowledgement timeouts, recording client/server events in development logs, and trying a short expiration time so the expiration notification can be observed without waiting a day.

## Official Socket.IO references

- [Introduction](https://socket.io/docs/v4/)
- [Emitting events and acknowledgements](https://socket.io/docs/v4/emitting-events/)
- [Rooms](https://socket.io/docs/v4/rooms/)
- [Client Socket instance and connection events](https://socket.io/docs/v4/client-socket-instance/)
- [Handling disconnections](https://socket.io/docs/v4/tutorial/handling-disconnections/)
