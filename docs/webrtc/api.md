# Voice Channels — REST API Reference

Durable workspace voice channel management and WebRTC connectivity endpoints.
For live call actions (join, leave, transports, Producers, Consumers, mute state), see the [signaling contract](./signaling.md).

## Base Path & Auth

All routes are mounted under `apps/api/src/modules/workspace/workspace.route.ts`:

```text
/api/v1/workspaces/:workspaceSlug/voice
```

- **Authentication:** Inherited from `workspace.route.ts` (`authMiddelware`). Unauthenticated requests return `401`.
- **Workspace access:** Every handler calls `getWorkspaceWithMembership(workspaceSlug, req.user!.id)`:
  - Unknown `workspaceSlug` → `404` (`WORKSPACE_NOT_FOUND`)
  - Authenticated non-member → `403` (`FORBIDDEN`)
- **Response envelope:** Matches `apps/api/src/common/responses/api-response.ts`:

```json
{
  "success": true,
  "data": {},
  "error": null
}
```

Errors return:

```json
{
  "success": false,
  "data": null,
  "error": "ERROR_CODE"
}
```

---

## Session 1 Endpoints

### 1. List Voice Channels

```http
GET /api/v1/workspaces/:workspaceSlug/voice/channels
```

- **Access:** Any workspace member (`OWNER`, `ADMIN`, `MEMBER`, `GUEST`).
- **Ordering:** `position ASC`, then `createdAt ASC`.
- **Note:** This returns durable channel definitions only. Live participant rosters come from Socket.IO (`voice:join` / room broadcasts).

**Path params**

| Param | Type | Rules |
|---|---|---|
| `workspaceSlug` | `string` | Required, non-empty |

**Response `200 OK`**

```json
{
  "success": true,
  "data": [
    {
      "id": "5b1f0f5c-3e3f-4e43-9d0d-8e5c3e1b2a10",
      "workspaceId": "f1a2b3c4-d5e6-4f70-8a9b-0c1d2e3f4a5b",
      "name": "General Voice",
      "topic": null,
      "position": 0,
      "createdAt": "2026-12-30T12:00:00.000Z",
      "updatedAt": "2026-12-30T12:00:00.000Z"
    }
  ],
  "error": null
}
```

**Errors**

| Status | Code | Cause |
|---|---|---|
| `401` | `UNAUTHORIZED` | Missing or invalid auth session |
| `403` | `FORBIDDEN` | User is not a member of this workspace |
| `404` | `WORKSPACE_NOT_FOUND` | Workspace slug does not exist |

---

### 2. Create Voice Channel

```http
POST /api/v1/workspaces/:workspaceSlug/voice/channels
```

- **Access:** `OWNER` or `ADMIN` only.
- **Uniqueness:** Channel names are unique per workspace (`@@unique([workspaceId, name])`).
- **Positioning:** If `position` is omitted, the server sets it to `(current max position) + 1` (or `0` for the first channel).

**Path params**

| Param | Type | Rules |
|---|---|---|
| `workspaceSlug` | `string` | Required, non-empty |

**Request body**

| Field | Type | Required | Rules |
|---|---|---|---|
| `name` | `string` | Yes | Trimmed, 1–64 characters |
| `topic` | `string \| null` | No | Trimmed, max 200 characters |
| `position` | `number` | No | Integer `>= 0` |

```json
{
  "name": "Standup",
  "topic": "Daily 10am sync"
}
```

**Response `201 Created`**

```json
{
  "success": true,
  "data": {
    "id": "9a7d2c1e-4b3a-4c5d-8e9f-1a2b3c4d5e6f",
    "workspaceId": "f1a2b3c4-d5e6-4f70-8a9b-0c1d2e3f4a5b",
    "name": "Standup",
    "topic": "Daily 10am sync",
    "position": 1,
    "createdAt": "2026-12-30T12:05:00.000Z",
    "updatedAt": "2026-12-30T12:05:00.000Z"
  },
  "error": null
}
```

**Errors**

| Status | Code | Cause |
|---|---|---|
| `400` | Validation error | Invalid or missing body/param fields |
| `401` | `UNAUTHORIZED` | Missing or invalid auth session |
| `403` | `FORBIDDEN` | Not a workspace member, or role is not `OWNER`/`ADMIN` |
| `404` | `WORKSPACE_NOT_FOUND` | Workspace slug does not exist |
| `409` | `VOICE_CHANNEL_ALREADY_EXISTS` | A channel with the same name already exists in this workspace |

---

## Side Effect on Existing Endpoint

### `POST /api/v1/workspaces`

Creating a workspace (`createWorkspaceForUser` in `workspace.service.ts`) automatically creates a default voice channel:

- `name`: `"General Voice"`
- `topic`: `null`
- `position`: `0`

---

## Session 2 Endpoint (Planned)

### Get ICE Server Configuration (STUN / TURN)

```http
GET /api/v1/workspaces/:workspaceSlug/voice/ice-servers
```

- **Access:** Any workspace member.
- **Purpose:** Issues short-lived coturn TURN credentials (`HMAC-SHA1`, bounded TTL) along with STUN/TURN URLs. Never returns or logs the shared TURN secret.

**Planned response `200 OK`**

```json
{
  "success": true,
  "data": {
    "iceServers": [
      { "urls": ["stun:turn.example.com:3478"] },
      {
        "urls": ["turn:turn.example.com:3478?transport=udp", "turns:turn.example.com:5349?transport=tcp"],
        "username": "1767100000:<userId>",
        "credential": "<hmac-sha1-base64>"
      }
    ],
    "ttlSeconds": 3600
  },
  "error": null
}
```

---

## Out of Scope for Sessions 1–2 (Optional Later)

- `PATCH /api/v1/workspaces/:workspaceSlug/voice/channels/:channelId` — rename, update topic, or reorder (`OWNER` / `ADMIN`).
- `DELETE /api/v1/workspaces/:workspaceSlug/voice/channels/:channelId` — delete channel (`OWNER` / `ADMIN`).
