# Bazi Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete Next.js workbench in `/root/bazi` for server-side Ziwei chart generation, PostgreSQL persistence, anonymous chart history, and OpenAI-compatible AI interpretation.

**Architecture:** Use a single Next.js App Router application with API routes for chart generation, history, AI streaming, and health checks. Persist charts and AI conversations with Prisma/PostgreSQL, and copy only the usable upstream `lib/ziwei` algorithm layer from `/tmp/ziwei-doushu-review`.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Prisma, PostgreSQL, Vitest, Playwright, OpenAI-compatible HTTP streaming.

---

## File Structure

- `package.json`: scripts and dependencies.
- `next.config.ts`: Next.js configuration.
- `tsconfig.json`: TypeScript strict settings and `@/*` path alias.
- `tailwind.config.ts`, `postcss.config.mjs`, `app/globals.css`: styling foundation.
- `prisma/schema.prisma`: PostgreSQL models for chart records, AI sessions, messages, and API logs.
- `lib/db/prisma.ts`: Prisma singleton.
- `lib/validation/birth.ts`: birth input schema and normalization.
- `lib/ziwei/*`: copied and adapted chart algorithm modules.
- `lib/charts/summary.ts`: chart summary extraction for list views.
- `lib/client-id.ts`: browser anonymous client ID helper.
- `lib/ai/client.ts`: OpenAI-compatible streaming client.
- `lib/ai/prompts.ts`: deterministic first-release interpretation prompt builder.
- `app/api/health/route.ts`: app and database health.
- `app/api/charts/route.ts`: create chart.
- `app/api/charts/recent/route.ts`: recent chart summaries.
- `app/api/charts/[id]/route.ts`: chart detail with `clientId` isolation.
- `app/api/interpret/route.ts`: AI streaming endpoint.
- `app/api/interpret/sessions/route.ts`: AI session history.
- `app/page.tsx`: redirect to `/workspace`.
- `app/workspace/page.tsx`: workbench shell.
- `app/charts/[id]/page.tsx`: saved chart loader.
- `components/workbench/*`: form, layout, history.
- `components/chart/*`: chart board and palace tile.
- `components/inspector/*`: palace/star detail panel.
- `components/ai/*`: AI chat panel.
- `tests/unit/*`: validation, summary, AI prompt tests.
- `tests/integration/*`: API route tests.
- `tests/e2e/workspace.spec.ts`: browser workflow.

---

### Task 1: Scaffold Next.js Project Foundation

**Files:**
- Create: `package.json`
- Create: `next.config.ts`
- Create: `tsconfig.json`
- Create: `postcss.config.mjs`
- Create: `tailwind.config.ts`
- Create: `app/layout.tsx`
- Create: `app/globals.css`
- Create: `app/page.tsx`
- Create: `.env.example`
- Modify: `.gitignore`

- [ ] **Step 1: Create dependency manifest**

Write `package.json`:

```json
{
  "name": "bazi-workbench",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev"
  },
  "dependencies": {
    "@prisma/client": "^6.19.0",
    "clsx": "^2.1.1",
    "iztro": "^2.5.8",
    "lunar-javascript": "^1.7.3",
    "next": "^15.5.19",
    "react": "^19.2.7",
    "react-dom": "^19.2.7",
    "zod": "^4.1.13"
  },
  "devDependencies": {
    "@playwright/test": "^1.57.0",
    "@tailwindcss/forms": "^0.5.10",
    "@types/node": "^20.19.25",
    "@types/react": "^19.2.7",
    "@types/react-dom": "^19.2.3",
    "autoprefixer": "^10.4.22",
    "postcss": "^8.5.6",
    "prisma": "^6.19.0",
    "tailwindcss": "^3.4.18",
    "typescript": "^5.9.3",
    "vitest": "^4.0.15"
  }
}
```

- [ ] **Step 2: Add core config files**

Write `next.config.ts`:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

Write `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "es2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

Write `postcss.config.mjs`:

```js
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config;
```

Write `tailwind.config.ts`:

```ts
import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f6f1e6',
        ink: '#1d2430',
        muted: '#667085',
        gold: '#b88728',
        slateAction: '#263246',
      },
    },
  },
  plugins: [forms],
};

export default config;
```

- [ ] **Step 3: Add root layout and redirect page**

Write `app/layout.tsx`:

```tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Bazi Workbench',
  description: 'Professional Ziwei chart workbench',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
```

Write `app/page.tsx`:

```tsx
import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/workspace');
}
```

Write `app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  color-scheme: light;
  --bg: #f6f1e6;
  --panel: #fffaf0;
  --line: #ded4bd;
  --ink: #1d2430;
  --muted: #667085;
  --gold: #b88728;
}

* {
  box-sizing: border-box;
}

html,
body {
  min-height: 100%;
  background: var(--bg);
  color: var(--ink);
}

body {
  margin: 0;
  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
```

- [ ] **Step 4: Add environment example and ignore rules**

Write `.env.example`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/bazi
AI_BASE_URL=https://api.example.com/v1
AI_API_KEY=replace-with-key
AI_MODEL=replace-with-model
NEXT_PUBLIC_APP_URL=http://localhost:3000
AI_TIMEOUT_MS=60000
AI_MAX_TOKENS=1600
```

Ensure `.gitignore` contains:

```gitignore
.superpowers/
node_modules/
.next/
.env
.env.local
*.log
coverage/
test-results/
playwright-report/
```

- [ ] **Step 5: Install dependencies**

Run:

```bash
npm install
```

Expected: `package-lock.json` is created and npm exits with code `0`.

- [ ] **Step 6: Verify foundation**

Run:

```bash
npm run typecheck
npm run build
```

Expected: both commands exit with code `0`.

- [ ] **Step 7: Commit**

Run:

```bash
git add package.json package-lock.json next.config.ts tsconfig.json postcss.config.mjs tailwind.config.ts app .env.example .gitignore
git commit -m "chore: scaffold bazi workbench app"
```

---

### Task 2: Copy and Verify Ziwei Algorithm Layer

**Files:**
- Create: `lib/ziwei/algorithm.ts`
- Create: `lib/ziwei/types.ts`
- Create: `lib/ziwei/constants.ts`
- Create: `lib/ziwei/sihua.ts`
- Create: `lib/ziwei/patterns.ts`
- Create: `lib/ziwei/cities.ts`
- Create: `lib/ziwei/famous.ts`
- Create: `lib/ziwei/lunar-javascript.d.ts`
- Create: `lib/charts/summary.ts`
- Create: `tests/unit/chart-summary.test.ts`
- Create: `tests/unit/generate-chart.test.ts`
- Create: `vitest.config.ts`

- [ ] **Step 1: Copy algorithm source files**

Run:

```bash
mkdir -p lib/ziwei
cp /tmp/ziwei-doushu-review/lib/ziwei/algorithm.ts lib/ziwei/algorithm.ts
cp /tmp/ziwei-doushu-review/lib/ziwei/types.ts lib/ziwei/types.ts
cp /tmp/ziwei-doushu-review/lib/ziwei/constants.ts lib/ziwei/constants.ts
cp /tmp/ziwei-doushu-review/lib/ziwei/sihua.ts lib/ziwei/sihua.ts
cp /tmp/ziwei-doushu-review/lib/ziwei/patterns.ts lib/ziwei/patterns.ts
cp /tmp/ziwei-doushu-review/lib/ziwei/cities.ts lib/ziwei/cities.ts
cp /tmp/ziwei-doushu-review/lib/ziwei/famous.ts lib/ziwei/famous.ts
cp /tmp/ziwei-doushu-review/lib/ziwei/lunar-javascript.d.ts lib/ziwei/lunar-javascript.d.ts
```

Expected: `find lib/ziwei -maxdepth 1 -type f` lists the copied files.

- [ ] **Step 2: Add Vitest config**

Write `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': new URL('.', import.meta.url).pathname,
    },
  },
});
```

- [ ] **Step 3: Add chart summary helper**

Write `lib/charts/summary.ts`:

```ts
import type { ZiweiChart } from '@/lib/ziwei/types';

export interface ChartSummary {
  mingGongName: string;
  mingGongStars: string[];
  shenGongName: string;
  wuxingJuName: string;
  currentDaXian: string | null;
}

export function buildChartSummary(chart: ZiweiChart): ChartSummary {
  const ming = chart.palaces.find(p => p.isMingGong);
  const shen = chart.palaces.find(p => p.isShenGong);
  const current = chart.daXians[chart.currentDaXianIndex];

  return {
    mingGongName: ming?.name ?? '命宫',
    mingGongStars: ming?.stars.filter(s => s.type === 'major').map(s => s.name) ?? [],
    shenGongName: shen?.name ?? '身宫',
    wuxingJuName: chart.wuxingJuName,
    currentDaXian: current ? `${current.startAge}-${current.endAge} ${current.palaceName}` : null,
  };
}
```

- [ ] **Step 4: Write algorithm smoke test**

Write `tests/unit/generate-chart.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { generateChart } from '@/lib/ziwei/algorithm';

describe('generateChart', () => {
  it('returns a complete twelve-palace chart for a fixed birth profile', () => {
    const chart = generateChart({
      year: 1990,
      month: 5,
      day: 12,
      hour: 4,
      gender: 'male',
      name: '测试',
    });

    expect(chart.palaces).toHaveLength(12);
    expect(chart.daXians.length).toBeGreaterThan(0);
    expect(chart.wuxingJuName.length).toBeGreaterThan(0);
    expect(chart.palaces.some(p => p.isMingGong)).toBe(true);
    expect(chart.palaces.some(p => p.stars.some(s => s.name === '紫微'))).toBe(true);
  });
});
```

Write `tests/unit/chart-summary.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildChartSummary } from '@/lib/charts/summary';
import { generateChart } from '@/lib/ziwei/algorithm';

describe('buildChartSummary', () => {
  it('extracts stable summary fields from a chart', () => {
    const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 4, gender: 'male' });
    const summary = buildChartSummary(chart);

    expect(summary.mingGongName).toContain('命');
    expect(Array.isArray(summary.mingGongStars)).toBe(true);
    expect(summary.wuxingJuName.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 5: Run tests and typecheck**

Run:

```bash
npm run test
npm run typecheck
```

Expected: tests pass and typecheck exits with code `0`.

- [ ] **Step 6: Commit**

Run:

```bash
git add lib tests vitest.config.ts
git commit -m "feat: add ziwei chart algorithm layer"
```

---

### Task 3: Add Prisma Schema and Database Client

**Files:**
- Create: `prisma/schema.prisma`
- Create: `lib/db/prisma.ts`
- Create: `lib/api/logging.ts`
- Create: `app/api/health/route.ts`

- [ ] **Step 1: Write Prisma schema**

Write `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model ChartRecord {
  id          String      @id @default(cuid())
  clientId    String
  name        String?
  gender      String
  year        Int
  month       Int
  day         Int
  hour        Int
  unknownTime Boolean     @default(false)
  province    String?
  city        String?
  longitude   Float?
  chartJson   Json
  summaryJson Json?
  createdAt   DateTime    @default(now())
  aiSessions  AiSession[]

  @@index([clientId, createdAt])
}

model AiSession {
  id            String       @id @default(cuid())
  chartRecordId String
  chartRecord   ChartRecord  @relation(fields: [chartRecordId], references: [id], onDelete: Cascade)
  topic         String?
  model         String
  status        String       @default("active")
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt
  messages      AiMessage[]

  @@index([chartRecordId, updatedAt])
}

model AiMessage {
  id         String    @id @default(cuid())
  sessionId  String
  session    AiSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  role       String
  content    String
  tokenUsage Json?
  createdAt  DateTime  @default(now())

  @@index([sessionId, createdAt])
}

model ApiLog {
  id           String   @id @default(cuid())
  route        String
  method       String
  statusCode   Int
  durationMs   Int
  errorSummary String?
  createdAt    DateTime @default(now())

  @@index([route, createdAt])
}
```

- [ ] **Step 2: Add Prisma singleton**

Write `lib/db/prisma.ts`:

```ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

- [ ] **Step 3: Add API logging helper**

Write `lib/api/logging.ts`:

```ts
import { prisma } from '@/lib/db/prisma';

export async function writeApiLog(input: {
  route: string;
  method: string;
  statusCode: number;
  durationMs: number;
  errorSummary?: string;
}) {
  try {
    await prisma.apiLog.create({ data: input });
  } catch {
    return;
  }
}
```

- [ ] **Step 4: Add health endpoint**

Write `app/api/health/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      database: 'ok',
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        database: 'error',
        error: error instanceof Error ? error.message : 'Unknown database error',
        durationMs: Date.now() - startedAt,
      },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 5: Generate Prisma client and migrate**

Run with a valid `DATABASE_URL` in `.env`:

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
```

Expected: Prisma client is generated and migration exits with code `0`.

- [ ] **Step 6: Verify health endpoint builds**

Run:

```bash
npm run typecheck
npm run build
```

Expected: both commands exit with code `0`.

- [ ] **Step 7: Commit**

Run:

```bash
git add prisma lib/db lib/api app/api/health
git commit -m "feat: add postgres persistence foundation"
```

---

### Task 4: Implement Birth Validation and Chart APIs

**Files:**
- Create: `lib/validation/birth.ts`
- Create: `app/api/charts/route.ts`
- Create: `app/api/charts/recent/route.ts`
- Create: `app/api/charts/[id]/route.ts`
- Create: `tests/unit/birth-validation.test.ts`
- Create: `tests/integration/charts-api.test.ts`

- [ ] **Step 1: Add birth validation tests**

Write `tests/unit/birth-validation.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { parseBirthInput } from '@/lib/validation/birth';

describe('parseBirthInput', () => {
  it('normalizes a valid known-time input', () => {
    const parsed = parseBirthInput({
      clientId: 'client-a',
      year: 1990,
      month: 5,
      day: 12,
      hour: 4,
      unknownTime: false,
      gender: 'male',
      name: '测试',
      city: '北京',
      longitude: 116.4,
    });

    expect(parsed.year).toBe(1990);
    expect(parsed.hour).toBe(4);
    expect(parsed.gender).toBe('male');
  });

  it('uses zi hour for unknown time', () => {
    const parsed = parseBirthInput({
      clientId: 'client-a',
      year: 1990,
      month: 5,
      day: 12,
      unknownTime: true,
      gender: 'female',
    });

    expect(parsed.hour).toBe(0);
    expect(parsed.unknownTime).toBe(true);
  });

  it('rejects invalid dates', () => {
    expect(() =>
      parseBirthInput({
        clientId: 'client-a',
        year: 2026,
        month: 2,
        day: 31,
        hour: 1,
        gender: 'male',
      }),
    ).toThrow('Invalid birth date');
  });
});
```

- [ ] **Step 2: Add birth validation implementation**

Write `lib/validation/birth.ts`:

```ts
import { z } from 'zod';
import type { BirthInfo } from '@/lib/ziwei/types';

const birthSchema = z.object({
  clientId: z.string().min(8).max(128),
  name: z.string().trim().max(80).optional(),
  year: z.coerce.number().int().min(1900).max(2026),
  month: z.coerce.number().int().min(1).max(12),
  day: z.coerce.number().int().min(1).max(31),
  hour: z.coerce.number().int().min(0).max(11).optional(),
  unknownTime: z.coerce.boolean().default(false),
  gender: z.enum(['male', 'female']),
  province: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  longitude: z.coerce.number().min(70).max(140).optional(),
});

export type ParsedBirthInput = BirthInfo & {
  clientId: string;
  unknownTime: boolean;
};

function isValidDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parseBirthInput(input: unknown): ParsedBirthInput {
  const parsed = birthSchema.parse(input);
  if (!isValidDate(parsed.year, parsed.month, parsed.day)) {
    throw new Error('Invalid birth date');
  }
  if (!parsed.unknownTime && parsed.hour === undefined) {
    throw new Error('Birth hour is required when unknownTime is false');
  }

  return {
    clientId: parsed.clientId,
    name: parsed.name || undefined,
    year: parsed.year,
    month: parsed.month,
    day: parsed.day,
    hour: parsed.unknownTime ? 0 : parsed.hour ?? 0,
    unknownTime: parsed.unknownTime,
    gender: parsed.gender,
    province: parsed.province || undefined,
    city: parsed.city || undefined,
    longitude: parsed.longitude,
  };
}
```

- [ ] **Step 3: Run validation tests**

Run:

```bash
npm run test -- tests/unit/birth-validation.test.ts
```

Expected: all validation tests pass.

- [ ] **Step 4: Add chart create API**

Write `app/api/charts/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { buildChartSummary } from '@/lib/charts/summary';
import { parseBirthInput } from '@/lib/validation/birth';
import { generateChart } from '@/lib/ziwei/algorithm';

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const input = parseBirthInput(await request.json());
    const chart = generateChart(input);
    const summary = buildChartSummary(chart);
    const record = await prisma.chartRecord.create({
      data: {
        clientId: input.clientId,
        name: input.name,
        gender: input.gender,
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        unknownTime: input.unknownTime,
        province: input.province,
        city: input.city,
        longitude: input.longitude,
        chartJson: chart,
        summaryJson: summary,
      },
      select: { id: true },
    });
    await writeApiLog({ route: '/api/charts', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
    return NextResponse.json({ chartId: record.id, chart });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Chart generation failed';
    await writeApiLog({ route: '/api/charts', method: 'POST', statusCode: 400, durationMs: Date.now() - startedAt, errorSummary: message });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
```

- [ ] **Step 5: Add recent and detail APIs**

Write `app/api/charts/recent/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get('clientId');
  if (!clientId || clientId.length < 8) {
    return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
  }

  const records = await prisma.chartRecord.findMany({
    where: { clientId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      name: true,
      gender: true,
      year: true,
      month: true,
      day: true,
      hour: true,
      unknownTime: true,
      city: true,
      summaryJson: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ records });
}
```

Write `app/api/charts/[id]/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get('clientId');
  if (!clientId || clientId.length < 8) {
    return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
  }

  const record = await prisma.chartRecord.findFirst({
    where: { id, clientId },
  });
  if (!record) {
    return NextResponse.json({ error: 'Chart not found' }, { status: 404 });
  }

  return NextResponse.json({
    record: {
      id: record.id,
      name: record.name,
      gender: record.gender,
      year: record.year,
      month: record.month,
      day: record.day,
      hour: record.hour,
      unknownTime: record.unknownTime,
      province: record.province,
      city: record.city,
      longitude: record.longitude,
      chart: record.chartJson,
      summary: record.summaryJson,
      createdAt: record.createdAt,
    },
  });
}
```

- [ ] **Step 6: Typecheck API routes**

Run:

```bash
npm run typecheck
```

Expected: typecheck exits with code `0`.

- [ ] **Step 7: Commit**

Run:

```bash
git add lib/validation app/api/charts tests/unit/birth-validation.test.ts
git commit -m "feat: add chart generation api"
```

---

### Task 5: Build Three-Column Workbench UI

**Files:**
- Create: `lib/client-id.ts`
- Create: `components/workbench/BirthProfileForm.tsx`
- Create: `components/workbench/ChartWorkspace.tsx`
- Create: `components/workbench/RecentCharts.tsx`
- Create: `components/chart/ChartBoard.tsx`
- Create: `components/chart/PalaceTile.tsx`
- Create: `components/inspector/InspectorPanel.tsx`
- Create: `app/workspace/page.tsx`
- Create: `app/charts/[id]/page.tsx`

- [ ] **Step 1: Add browser client ID helper**

Write `lib/client-id.ts`:

```ts
const STORAGE_KEY = 'bazi-client-id';

export function getClientId() {
  if (typeof window === 'undefined') return '';
  const existing = window.localStorage.getItem(STORAGE_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  window.localStorage.setItem(STORAGE_KEY, id);
  return id;
}
```

- [ ] **Step 2: Add birth profile form**

Write `components/workbench/BirthProfileForm.tsx`:

```tsx
'use client';

import { useState } from 'react';

export interface BirthFormValues {
  name: string;
  year: string;
  month: string;
  day: string;
  hour: string;
  unknownTime: boolean;
  gender: 'male' | 'female';
  city: string;
  longitude: string;
}

const initialValues: BirthFormValues = {
  name: '',
  year: '1990',
  month: '5',
  day: '12',
  hour: '4',
  unknownTime: false,
  gender: 'male',
  city: '',
  longitude: '',
};

export function BirthProfileForm({
  loading,
  onSubmit,
}: {
  loading: boolean;
  onSubmit: (values: BirthFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);

  function update<K extends keyof BirthFormValues>(key: K, value: BirthFormValues[K]) {
    setValues(current => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="space-y-4 rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4"
      onSubmit={event => {
        event.preventDefault();
        onSubmit(values);
      }}
    >
      <div>
        <label className="text-xs font-medium text-muted">姓名</label>
        <input className="mt-1 w-full rounded-md border border-[var(--line)] bg-white px-3 py-2 text-sm" value={values.name} onChange={event => update('name', event.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input aria-label="年份" className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" value={values.year} onChange={event => update('year', event.target.value)} />
        <input aria-label="月份" className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" value={values.month} onChange={event => update('month', event.target.value)} />
        <input aria-label="日期" className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" value={values.day} onChange={event => update('day', event.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" value={values.gender} onChange={event => update('gender', event.target.value as 'male' | 'female')}>
          <option value="male">男</option>
          <option value="female">女</option>
        </select>
        <input aria-label="时辰" disabled={values.unknownTime} className="rounded-md border border-[var(--line)] px-3 py-2 text-sm disabled:bg-stone-100" value={values.hour} onChange={event => update('hour', event.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={values.unknownTime} onChange={event => update('unknownTime', event.target.checked)} />
        时辰不详
      </label>
      <div className="grid grid-cols-2 gap-2">
        <input aria-label="城市" className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" value={values.city} onChange={event => update('city', event.target.value)} />
        <input aria-label="经度" className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" value={values.longitude} onChange={event => update('longitude', event.target.value)} />
      </div>
      <button className="w-full rounded-md bg-slateAction px-4 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={loading}>
        {loading ? '起盘中' : '起盘'}
      </button>
    </form>
  );
}
```

- [ ] **Step 3: Add chart board components**

Write `components/chart/PalaceTile.tsx`:

```tsx
import clsx from 'clsx';
import type { Palace } from '@/lib/ziwei/types';

export function PalaceTile({
  palace,
  selected,
  onSelect,
}: {
  palace: Palace;
  selected: boolean;
  onSelect: () => void;
}) {
  const majorStars = palace.stars.filter(star => star.type === 'major');
  return (
    <button
      className={clsx(
        'min-h-28 rounded-md border p-2 text-left transition',
        selected ? 'border-gold bg-amber-50' : 'border-[var(--line)] bg-white hover:border-gold',
      )}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{palace.name}</span>
        {palace.isCurrentDaXian && <span className="text-gold">大限</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {majorStars.map(star => (
          <span key={star.name} className="rounded bg-stone-100 px-1.5 py-0.5 text-xs font-medium text-ink">
            {star.name}{star.siHua ? `化${star.siHua}` : ''}
          </span>
        ))}
      </div>
      {palace.isEmpty && <div className="mt-2 text-xs text-muted">借对宫</div>}
    </button>
  );
}
```

Write `components/chart/ChartBoard.tsx`:

```tsx
import type { Palace, ZiweiChart } from '@/lib/ziwei/types';
import { PalaceTile } from '@/components/chart/PalaceTile';

const palacePositions = [
  'col-start-1 row-start-1',
  'col-start-2 row-start-1',
  'col-start-3 row-start-1',
  'col-start-4 row-start-1',
  'col-start-4 row-start-2',
  'col-start-4 row-start-3',
  'col-start-4 row-start-4',
  'col-start-3 row-start-4',
  'col-start-2 row-start-4',
  'col-start-1 row-start-4',
  'col-start-1 row-start-3',
  'col-start-1 row-start-2',
];

export function ChartBoard({
  chart,
  selectedBranch,
  onSelectPalace,
}: {
  chart: ZiweiChart;
  selectedBranch: number | null;
  onSelectPalace: (palace: Palace) => void;
}) {
  return (
    <div className="grid grid-cols-4 grid-rows-4 gap-2 rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
      {chart.palaces.map((palace, index) => (
        <div key={`${palace.branch}-${palace.name}`} className={palacePositions[index]}>
          <PalaceTile
            palace={palace}
            selected={selectedBranch === palace.branch}
            onSelect={() => onSelectPalace(palace)}
          />
        </div>
      ))}
      <div className="col-start-2 col-end-4 row-start-2 row-end-4 flex flex-col items-center justify-center rounded-md border border-dashed border-gold bg-amber-50 p-4 text-center">
        <div className="text-lg font-semibold">命盘</div>
        <div className="mt-2 text-sm text-muted">{chart.wuxingJuName}</div>
        <div className="mt-1 text-xs text-muted">当前年龄 {chart.currentAge}</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Add inspector and history components**

Write `components/inspector/InspectorPanel.tsx`:

```tsx
import type { Palace } from '@/lib/ziwei/types';

export function InspectorPanel({ palace }: { palace: Palace | null }) {
  if (!palace) {
    return (
      <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
        <h2 className="text-sm font-semibold">详情</h2>
        <p className="mt-2 text-sm text-muted">选择一个宫位查看星曜和借宫信息。</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
      <h2 className="text-sm font-semibold">{palace.name}</h2>
      <div className="mt-3 space-y-2 text-sm">
        <div>地支序号：{palace.branch}</div>
        <div>宫干序号：{palace.stem}</div>
        <div>大限：{palace.daXianAge ? `${palace.daXianAge[0]}-${palace.daXianAge[1]}` : '无'}</div>
        {palace.isEmpty && <div>空宫借对宫：{palace.borrowedFromName} {palace.borrowedStars?.join('、')}</div>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {palace.stars.map(star => (
          <span key={`${star.name}-${star.type}`} className="rounded bg-white px-2 py-1 text-xs">
            {star.name}{star.siHua ? `化${star.siHua}` : ''}
          </span>
        ))}
      </div>
    </section>
  );
}
```

Write `components/workbench/RecentCharts.tsx`:

```tsx
export interface RecentChartRow {
  id: string;
  name: string | null;
  gender: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  city: string | null;
}

export function RecentCharts({
  records,
  onLoad,
}: {
  records: RecentChartRow[];
  onLoad: (id: string) => void;
}) {
  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
      <h2 className="text-sm font-semibold">最近命盘</h2>
      <div className="mt-3 space-y-2">
        {records.length === 0 && <p className="text-sm text-muted">暂无记录</p>}
        {records.map(record => (
          <button key={record.id} className="block w-full rounded-md bg-white px-3 py-2 text-left text-sm hover:bg-amber-50" onClick={() => onLoad(record.id)}>
            <div className="font-medium">{record.name || '未命名'} · {record.gender === 'male' ? '男' : '女'}</div>
            <div className="text-xs text-muted">{record.year}-{record.month}-{record.day} · {record.city || '未填城市'}</div>
          </button>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Add workbench container**

Write `components/workbench/ChartWorkspace.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { ChartBoard } from '@/components/chart/ChartBoard';
import { InspectorPanel } from '@/components/inspector/InspectorPanel';
import { BirthProfileForm, type BirthFormValues } from '@/components/workbench/BirthProfileForm';
import { RecentCharts, type RecentChartRow } from '@/components/workbench/RecentCharts';
import { getClientId } from '@/lib/client-id';
import type { Palace, ZiweiChart } from '@/lib/ziwei/types';

export function ChartWorkspace({ initialChart, initialChartId }: { initialChart?: ZiweiChart; initialChartId?: string }) {
  const [clientId, setClientId] = useState('');
  const [chart, setChart] = useState<ZiweiChart | null>(initialChart ?? null);
  const [chartId, setChartId] = useState(initialChartId ?? '');
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);
  const [records, setRecords] = useState<RecentChartRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = getClientId();
    setClientId(id);
    fetch(`/api/charts/recent?clientId=${encodeURIComponent(id)}`)
      .then(res => res.json())
      .then(data => setRecords(data.records ?? []))
      .catch(() => setRecords([]));
  }, []);

  async function submit(values: BirthFormValues) {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          name: values.name || undefined,
          year: Number(values.year),
          month: Number(values.month),
          day: Number(values.day),
          hour: values.unknownTime ? undefined : Number(values.hour),
          unknownTime: values.unknownTime,
          gender: values.gender,
          city: values.city || undefined,
          longitude: values.longitude ? Number(values.longitude) : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '起盘失败');
      setChart(data.chart);
      setChartId(data.chartId);
      setSelectedPalace(data.chart.palaces.find((p: Palace) => p.isMingGong) ?? data.chart.palaces[0]);
      const recent = await fetch(`/api/charts/recent?clientId=${encodeURIComponent(clientId)}`).then(res => res.json());
      setRecords(recent.records ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '起盘失败');
    } finally {
      setLoading(false);
    }
  }

  async function loadRecord(id: string) {
    const data = await fetch(`/api/charts/${id}?clientId=${encodeURIComponent(clientId)}`).then(res => res.json());
    if (data.record?.chart) {
      setChartId(id);
      setChart(data.record.chart);
      setSelectedPalace(data.record.chart.palaces.find((p: Palace) => p.isMingGong) ?? data.record.chart.palaces[0]);
    }
  }

  return (
    <main className="min-h-screen bg-paper p-4">
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(520px,1fr)_340px]">
        <aside className="space-y-4">
          <BirthProfileForm loading={loading} onSubmit={submit} />
          {error && <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <RecentCharts records={records} onLoad={loadRecord} />
        </aside>
        <section>
          {chart ? (
            <ChartBoard chart={chart} selectedBranch={selectedPalace?.branch ?? null} onSelectPalace={setSelectedPalace} />
          ) : (
            <div className="flex min-h-[520px] items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--panel)] text-muted">
              输入出生信息后生成命盘
            </div>
          )}
        </section>
        <aside className="space-y-4">
          <InspectorPanel palace={selectedPalace} />
          <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4 text-sm text-muted">
            AI 解读将在后续任务接入。当前命盘 ID：{chartId || '无'}
          </div>
        </aside>
      </div>
    </main>
  );
}
```

- [ ] **Step 6: Add routes**

Write `app/workspace/page.tsx`:

```tsx
import { ChartWorkspace } from '@/components/workbench/ChartWorkspace';

export default function WorkspacePage() {
  return <ChartWorkspace />;
}
```

Write `app/charts/[id]/page.tsx`:

```tsx
import { ChartWorkspace } from '@/components/workbench/ChartWorkspace';

export default function ChartDetailPage() {
  return <ChartWorkspace />;
}
```

- [ ] **Step 7: Verify UI compiles**

Run:

```bash
npm run typecheck
npm run build
```

Expected: both commands exit with code `0`.

- [ ] **Step 8: Commit**

Run:

```bash
git add app components lib/client-id.ts
git commit -m "feat: build chart workbench ui"
```

---

### Task 6: Add OpenAI-Compatible AI Gateway and Streaming API

**Files:**
- Create: `lib/ai/client.ts`
- Create: `lib/ai/prompts.ts`
- Create: `app/api/interpret/route.ts`
- Create: `app/api/interpret/sessions/route.ts`
- Create: `tests/unit/ai-prompts.test.ts`

- [ ] **Step 1: Add prompt test**

Write `tests/unit/ai-prompts.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildInterpretPrompt } from '@/lib/ai/prompts';

describe('buildInterpretPrompt', () => {
  it('includes chart and focus context', () => {
    const prompt = buildInterpretPrompt({
      chart: { wuxingJuName: '水二局', palaces: [] },
      focus: { type: 'palace', label: '命宫' },
      question: '事业如何',
    });

    expect(prompt).toContain('水二局');
    expect(prompt).toContain('命宫');
    expect(prompt).toContain('事业如何');
  });
});
```

- [ ] **Step 2: Add prompt builder**

Write `lib/ai/prompts.ts`:

```ts
export function buildInterpretPrompt(input: {
  chart: unknown;
  focus?: { type: string; label: string } | null;
  question: string;
}) {
  return [
    '你是一名紫微斗数分析助手。回答必须基于用户命盘 JSON，不编造不存在的星曜。',
    '表达方式要专业、克制、可执行。',
    input.focus ? `当前关注：${input.focus.type} / ${input.focus.label}` : '当前关注：整盘总览',
    `用户问题：${input.question}`,
    `命盘 JSON：${JSON.stringify(input.chart).slice(0, 24000)}`,
  ].join('\n\n');
}
```

- [ ] **Step 3: Add AI streaming client**

Write `lib/ai/client.ts`:

```ts
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function createChatCompletionStream(messages: ChatMessage[]) {
  const baseUrl = process.env.AI_BASE_URL;
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!baseUrl || !apiKey || !model) {
    throw new Error('AI provider is not configured');
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      max_tokens: Number(process.env.AI_MAX_TOKENS || 1600),
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`AI provider failed with status ${response.status}`);
  }

  return response.body;
}
```

- [ ] **Step 4: Add AI interpretation API**

Write `app/api/interpret/route.ts`:

```ts
import { prisma } from '@/lib/db/prisma';
import { createChatCompletionStream } from '@/lib/ai/client';
import { buildInterpretPrompt } from '@/lib/ai/prompts';

export async function POST(request: Request) {
  const body = await request.json();
  const chartId = String(body.chartId || '');
  const clientId = String(body.clientId || '');
  const question = String(body.question || '');
  const sessionId = body.sessionId ? String(body.sessionId) : null;
  const focus = body.focus ?? null;

  if (!chartId || !clientId || !question) {
    return Response.json({ error: 'chartId, clientId and question are required' }, { status: 400 });
  }

  const chart = await prisma.chartRecord.findFirst({ where: { id: chartId, clientId } });
  if (!chart) {
    return Response.json({ error: 'Chart not found' }, { status: 404 });
  }

  const session = sessionId
    ? await prisma.aiSession.findFirst({ where: { id: sessionId, chartRecordId: chart.id } })
    : await prisma.aiSession.create({
        data: {
          chartRecordId: chart.id,
          topic: focus?.label ?? '整盘总览',
          model: process.env.AI_MODEL || 'unknown',
        },
      });

  if (!session) {
    return Response.json({ error: 'AI session not found' }, { status: 404 });
  }

  await prisma.aiMessage.create({ data: { sessionId: session.id, role: 'user', content: question } });
  const prompt = buildInterpretPrompt({ chart: chart.chartJson, focus, question });
  const providerStream = await createChatCompletionStream([
    { role: 'system', content: 'You answer in Simplified Chinese.' },
    { role: 'user', content: prompt },
  ]);

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let assistantText = '';

  const stream = new ReadableStream({
    async start(controller) {
      const reader = providerStream.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          assistantText += chunk;
          controller.enqueue(encoder.encode(chunk));
        }
        await prisma.aiMessage.create({ data: { sessionId: session.id, role: 'assistant', content: assistantText } });
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}
```

- [ ] **Step 5: Add AI session history API**

Write `app/api/interpret/sessions/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chartId = searchParams.get('chartId') || '';
  const clientId = searchParams.get('clientId') || '';
  if (!chartId || !clientId) {
    return NextResponse.json({ error: 'chartId and clientId are required' }, { status: 400 });
  }

  const chart = await prisma.chartRecord.findFirst({ where: { id: chartId, clientId }, select: { id: true } });
  if (!chart) {
    return NextResponse.json({ error: 'Chart not found' }, { status: 404 });
  }

  const sessions = await prisma.aiSession.findMany({
    where: { chartRecordId: chart.id },
    orderBy: { updatedAt: 'desc' },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  return NextResponse.json({ sessions });
}
```

- [ ] **Step 6: Run tests and typecheck**

Run:

```bash
npm run test -- tests/unit/ai-prompts.test.ts
npm run typecheck
```

Expected: tests pass and typecheck exits with code `0`.

- [ ] **Step 7: Commit**

Run:

```bash
git add lib/ai app/api/interpret tests/unit/ai-prompts.test.ts
git commit -m "feat: add ai interpretation api"
```

---

### Task 7: Wire AI Panel Into Workbench

**Files:**
- Create: `components/ai/AiPanel.tsx`
- Modify: `components/workbench/ChartWorkspace.tsx`

- [ ] **Step 1: Add AI panel component**

Write `components/ai/AiPanel.tsx`:

```tsx
'use client';

import { useState } from 'react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function AiPanel({
  chartId,
  clientId,
  focus,
}: {
  chartId: string;
  clientId: string;
  focus: { type: string; label: string } | null;
}) {
  const [question, setQuestion] = useState('请解读当前命盘重点');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  async function ask() {
    if (!chartId || !clientId || !question.trim()) return;
    setLoading(true);
    const userText = question.trim();
    setMessages(current => [...current, { role: 'user', content: userText }, { role: 'assistant', content: '' }]);
    setQuestion('');

    try {
      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chartId, clientId, question: userText, focus }),
      });
      if (!response.ok || !response.body) throw new Error('AI 解读失败');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages(current => {
          const next = [...current];
          next[next.length - 1] = { role: 'assistant', content: answer };
          return next;
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI 解读失败';
      setMessages(current => {
        const next = [...current];
        next[next.length - 1] = { role: 'assistant', content: message };
        return next;
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
      <h2 className="text-sm font-semibold">AI 解读</h2>
      <div className="mt-3 max-h-72 space-y-3 overflow-auto text-sm">
        {messages.length === 0 && <p className="text-muted">生成命盘后可针对当前宫位或整盘追问。</p>}
        {messages.map((message, index) => (
          <div key={index} className={message.role === 'user' ? 'text-ink' : 'rounded-md bg-white p-3 text-ink'}>
            <div className="mb-1 text-xs text-muted">{message.role === 'user' ? '你' : 'AI'}</div>
            <div className="whitespace-pre-wrap leading-6">{message.content}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        <textarea className="min-h-20 w-full rounded-md border border-[var(--line)] px-3 py-2 text-sm" value={question} onChange={event => setQuestion(event.target.value)} />
        <button className="w-full rounded-md bg-slateAction px-4 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={!chartId || loading} onClick={ask}>
          {loading ? '解读中' : '发送'}
        </button>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Replace temporary AI text with AI panel**

Modify `components/workbench/ChartWorkspace.tsx` imports:

```tsx
import { AiPanel } from '@/components/ai/AiPanel';
```

Replace the right-column temporary AI text:

```tsx
<AiPanel
  chartId={chartId}
  clientId={clientId}
  focus={selectedPalace ? { type: 'palace', label: selectedPalace.name } : null}
/>
```

- [ ] **Step 3: Verify AI UI compiles**

Run:

```bash
npm run typecheck
npm run build
```

Expected: both commands exit with code `0`.

- [ ] **Step 4: Commit**

Run:

```bash
git add components/ai components/workbench/ChartWorkspace.tsx
git commit -m "feat: connect ai panel to workbench"
```

---

### Task 8: Add End-to-End Verification and Final Runtime Checks

**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/workspace.spec.ts`
- Modify: `README.md`

- [ ] **Step 1: Add Playwright config**

Write `playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:3000/workspace',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
```

- [ ] **Step 2: Add workspace E2E test**

Write `tests/e2e/workspace.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('generates a chart and opens inspector', async ({ page }) => {
  await page.goto('/workspace');
  await page.getByRole('button', { name: '起盘' }).click();
  await expect(page.getByText('命盘')).toBeVisible();
  await expect(page.getByText('详情')).toBeVisible();
  await page.getByRole('button').filter({ hasText: '命宫' }).first().click();
  await expect(page.getByText('地支序号')).toBeVisible();
});
```

- [ ] **Step 3: Add README**

Write `README.md`:

```md
# Bazi Workbench

Professional Ziwei chart workbench built with Next.js, PostgreSQL, Prisma, and an OpenAI-compatible AI gateway.

## Setup

```bash
npm install
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run dev
```

Required environment variables:

```env
DATABASE_URL=
AI_BASE_URL=
AI_API_KEY=
AI_MODEL=
NEXT_PUBLIC_APP_URL=
```

Open `http://localhost:3000/workspace`.

## Verification

```bash
npm run typecheck
npm run test
npm run build
npm run test:e2e
```
```

- [ ] **Step 4: Run full verification**

Run:

```bash
npm run typecheck
npm run test
npm run build
```

Expected: all commands exit with code `0`.

- [ ] **Step 5: Run E2E verification**

Run with database and app environment configured:

```bash
npm run test:e2e
```

Expected: Playwright reports the workspace test passed.

- [ ] **Step 6: Start runtime server**

Run:

```bash
npm run dev
```

Expected: Next.js serves the app on `http://localhost:3000`. Keep this server running for user validation if the port is free.

- [ ] **Step 7: Commit**

Run:

```bash
git add playwright.config.ts tests/e2e README.md
git commit -m "test: add workspace end-to-end verification"
```

---

## Self-Review

- Spec coverage: Tasks cover scaffold, copied algorithm layer, PostgreSQL/Prisma persistence, chart APIs, workbench UI, recent history, AI streaming, AI persistence, health endpoint, testing, and README.
- Scope: The plan excludes accounts, payments, admin tools, full dark theme, and upstream UI compatibility, matching the approved design.
- Type consistency: `clientId`, `chartId`, `chartJson`, `summaryJson`, `AiSession`, and `AiMessage` names are consistent across schema, APIs, and UI.
