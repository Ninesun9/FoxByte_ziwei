# Bazi/Ziwei Workbench Design

## Goal

Build a complete, maintainable Next.js application in `/root/bazi` for server-side Ziwei chart generation, PostgreSQL persistence, and OpenAI-compatible AI interpretation. The first release is a professional workbench, not a marketing site.

## Source Strategy

The project will not inherit the incomplete upstream frontend. It will copy and adapt the usable algorithm layer from `/tmp/ziwei-doushu-review/lib/ziwei` into the new project.

Reusable source areas:

- `lib/ziwei/algorithm.ts`
- `lib/ziwei/types.ts`
- `lib/ziwei/constants.ts`
- `lib/ziwei/sihua.ts`
- `lib/ziwei/patterns.ts`
- `lib/ziwei/cities.ts`
- `lib/ziwei/famous.ts` if useful for seed/demo data

The incomplete upstream pages, missing component paths, and missing API routes are out of scope.

## Architecture

Use a Next.js single application:

- Next.js App Router for pages and API routes.
- PostgreSQL with Prisma for persistence.
- A server-side AI gateway using an OpenAI-compatible HTTP API configured through environment variables.
- Node process deployment with `next build && next start`.

The app remains a monolith for the first release. This keeps the first version operational while leaving clean boundaries for future user accounts, payment, richer AI workflows, and operational dashboards.

## Product Scope

First release route structure:

- `/` redirects to `/workspace`.
- `/workspace` is the main professional chart workbench.
- `/charts/[id]` loads a saved anonymous chart.
- `/api/health` reports basic app and database status.

The first release includes:

- Birth profile form.
- Server-side chart generation.
- PostgreSQL chart persistence.
- Anonymous recent chart history using a browser-generated `clientId`.
- Twelve-palace chart board.
- Palace and star inspector.
- AI interpretation with streaming output.
- AI session/message persistence.
- Basic API logging.

The first release does not include:

- User accounts.
- Payments or memberships.
- Public marketing pages.
- Admin console.
- Full dark theme.
- Compatibility with the incomplete upstream UI.

## Workbench Layout

Use a three-column professional layout on desktop:

- Left column: birth form, submit controls, recent anonymous charts.
- Center column: twelve-palace chart board, with center summary containing birth data, lunar info, five-elements class, and current decadal range.
- Right column: palace/star inspector and AI interpretation panel.

Mobile layout collapses into stacked sections:

- Birth form.
- Chart board.
- Inspector.
- AI panel.
- Recent charts.

The UI should be quiet and tool-focused. Use a light theme by default: warm paper background, ink-like text, restrained gold accent, and deep blue-gray action surfaces.

## Data Flow

Chart generation:

1. User submits birth information.
2. Frontend sends `POST /api/charts`.
3. Server validates input.
4. Server calls `generateChart()`.
5. Server stores birth parameters and chart JSON in PostgreSQL.
6. Server returns `{ chartId, chart }`.
7. Frontend renders the chart board and inspector.

AI interpretation:

1. User starts an interpretation or asks a question for a chart.
2. Frontend sends `POST /api/interpret` with `chartId`, messages, and optional focus.
3. Server loads the chart, creates or updates an AI session, calls the configured OpenAI-compatible provider, and streams text back.
4. Server persists user and assistant messages.
5. Frontend renders the streaming answer without blocking chart inspection.

Recent history:

1. Browser stores a generated `clientId`.
2. Chart records are associated with `clientId`.
3. Recent charts API returns summary rows only.
4. Loading a chart validates that the requester has the same `clientId`.

## Database Model

Use Prisma models equivalent to:

### ChartRecord

- `id`
- `clientId`
- `name` optional
- `gender`
- `year`
- `month`
- `day`
- `hour`
- `unknownTime`
- `province` optional
- `city` optional
- `longitude` optional
- `chartJson`
- `summaryJson` optional
- `createdAt`

### AiSession

- `id`
- `chartRecordId`
- `topic` optional
- `model`
- `status`
- `createdAt`
- `updatedAt`

### AiMessage

- `id`
- `sessionId`
- `role`
- `content`
- `tokenUsage` optional
- `createdAt`

### ApiLog

- `id`
- `route`
- `method`
- `statusCode`
- `durationMs`
- `errorSummary` optional
- `createdAt`

The schema should be designed so a future `User` table can be added and linked to `ChartRecord` and `AiSession` without rewriting the core chart flow.

## API Design

### `POST /api/charts`

Input:

- Birth year, month, day.
- Hour or unknown-time flag.
- Gender.
- Optional name, province, city, longitude.
- `clientId`.

Output:

- `chartId`
- `chart`

Behavior:

- Validate all required fields server-side.
- Reject invalid dates or out-of-range values.
- Generate chart using the local algorithm.
- Persist record before returning success.

### `GET /api/charts/recent?clientId=...`

Output:

- Recent chart summaries for that client only.

Behavior:

- Do not return full chart JSON.
- Limit result count.

### `GET /api/charts/:id`

Output:

- Full chart record if `clientId` matches.

Behavior:

- Use weak anonymous isolation with `clientId`.
- Return 404 for missing or non-matching records.

### `POST /api/interpret`

Input:

- `chartId`
- `clientId`
- `messages`
- Optional `sessionId`
- Optional focus object for selected palace/star.

Output:

- Streaming text response.

Behavior:

- Validate chart ownership through `clientId`.
- Create or reuse AI session.
- Persist user message.
- Stream assistant response from configured provider.
- Persist assistant message after completion.
- If provider fails, return a structured error and preserve existing chart state.

### `GET /api/interpret/sessions?chartId=...&clientId=...`

Output:

- AI sessions and message summaries for a chart owned by the anonymous client.

## Environment

Required:

```env
DATABASE_URL=
AI_BASE_URL=
AI_API_KEY=
AI_MODEL=
NEXT_PUBLIC_APP_URL=
```

Optional:

```env
AI_TIMEOUT_MS=
AI_MAX_TOKENS=
```

## Component Structure

Proposed files:

- `components/workbench/ChartWorkspace.tsx`
- `components/workbench/BirthProfileForm.tsx`
- `components/workbench/RecentCharts.tsx`
- `components/chart/ChartBoard.tsx`
- `components/chart/PalaceTile.tsx`
- `components/inspector/InspectorPanel.tsx`
- `components/ai/AiPanel.tsx`
- `lib/ziwei/*`
- `lib/db/prisma.ts`
- `lib/ai/client.ts`
- `lib/ai/prompts.ts`
- `lib/validation/birth.ts`
- `app/api/charts/route.ts`
- `app/api/charts/[id]/route.ts`
- `app/api/charts/recent/route.ts`
- `app/api/interpret/route.ts`
- `app/api/interpret/sessions/route.ts`
- `app/api/health/route.ts`

## Error Handling

- Client-side validation prevents common form mistakes.
- Server-side validation is authoritative.
- Database write failure makes chart generation fail rather than silently losing data.
- AI failure does not destroy or hide the chart.
- Streaming errors show a recoverable message in the AI panel.
- API logs store route, status, duration, and error summary only.

## Testing

Minimum verification before first handoff:

- Unit test for `generateChart()` wrapper with a fixed birth profile.
- Unit test for birth input validation.
- Integration test for `POST /api/charts` against a test database or isolated schema.
- Mocked streaming test for `/api/interpret`.
- Playwright flow: open `/workspace`, submit valid birth data, see chart board, click a palace, send an AI question.

## Implementation Order

1. Scaffold Next.js, TypeScript, Tailwind, Prisma.
2. Copy and adapt Ziwei algorithm layer.
3. Add Prisma schema and database client.
4. Add validation and chart API.
5. Build workbench layout and chart rendering.
6. Add recent charts.
7. Add AI gateway and streaming API.
8. Add AI panel.
9. Add tests and final verification.

## Open Decisions

No open product decisions remain for the first release. Database is PostgreSQL, deployment is Node process, AI provider uses OpenAI-compatible environment variables, and the UI is the three-column professional workbench.
