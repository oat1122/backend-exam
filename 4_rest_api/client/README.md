# Client — React + Vite + TypeScript

Admin UI สำหรับเรียกใช้ API ที่ทำใน [`../server/`](../server/) — นอกเหนือจากโจทย์ใน [api_exam.md](../server/api_exam.md) ที่กำหนดเฉพาะ Backend แต่ทำเพิ่มเพื่อแสดง end-to-end usability และ best-practice ฝั่ง FE.

## Quick start

```powershell
# จาก client/
npm install
cp .env.example .env       # ตั้ง VITE_API_URL ถ้าจำเป็น (default: http://localhost:8000/api/v1)
npm run dev                # http://localhost:5173
npm run build              # tsc -b && vite build
npm run lint
```

Server ต้องรันที่ `http://localhost:8000` ก่อน — CORS ฝั่ง BE allow origin `http://localhost:5173` แล้ว.

---

## Stack (locked)

| Layer         | Pick                                                     | Why                                                                               |
| ------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Build / dev   | **Vite 8** + React 19 + TypeScript 6                     | Fast HMR, ES module dev server                                                    |
| HTTP          | **axios**                                                | Interceptor + typed instance, error shape เดียว                                   |
| Server state  | **`@tanstack/react-query` v5**                           | Cache, refetch, invalidation, optimistic UX                                       |
| Routing       | **react-router-dom v7**                                  | `createBrowserRouter` + nested routes + lazy chunks                               |
| Forms         | **react-hook-form** + **zod** + `@hookform/resolvers`    | Schema-driven validation, FE↔BE contract เดียว                                    |
| UI primitives | **shadcn/ui** (preset `radix-nova`, baseColor `neutral`) | Owned by project, ไม่ใช่ black-box, accessible by default                         |
| Styling       | **Tailwind CSS v4** (CSS-first config)                   | No `tailwind.config.ts`, ใช้ `@theme` ใน `index.css`                              |
| Tables        | `@tanstack/react-table`                                  | Headless, ใช้ร่วมกับ shadcn `<Table>` primitive                                   |
| Drag & drop   | `@dnd-kit/core` + `@dnd-kit/sortable`                    | Accessible DnD สำหรับ Classroom Board (drag student ข้ามห้อง / reorder ใน column) |
| Notifications | `sonner`                                                 | Toast (mount ใน `main.tsx`)                                                       |
| Theming       | `next-themes`                                            | Dark mode + system preference                                                     |

---

## โครงสร้างไฟล์

```
client/
├── .env.example                 # template (copy → .env)
├── index.html                   # Vite entry HTML
├── vite.config.ts               # Vite + Tailwind v4 plugin + alias "@" → src
├── tsconfig*.json               # split: base / app / node
├── components.json              # shadcn config (preset radix-nova, neutral)
├── eslint.config.js             # flat config, react-hooks rules
└── src/
    ├── main.tsx                 # ENTRY: providers (Theme + QueryClient + Tooltip + Router + Toaster)
    ├── router.tsx               # createBrowserRouter — single source ของทุก route + lazy()
    ├── index.css                # Tailwind + theme tokens + global styles
    ├── lib/
    │   ├── api.ts               # axios instance + api.{get,list,post,patch,put,delete} + extractErrorMessage
    │   ├── query-client.ts      # QueryClient defaults (staleTime, retry policy)
    │   └── utils.ts             # cn() — clsx + tailwind-merge
    ├── hooks/                   # reusable hooks
    │   ├── useDebounce.ts       # debounce filter input
    │   ├── useSearchParamsState.ts  # URL ↔ state (filter state อยู่ใน URL)
    │   └── use-mobile.ts        # responsive breakpoint (จาก shadcn sidebar)
    ├── components/
    │   ├── ui/                  # shadcn primitives (install ผ่าน CLI เท่านั้น)
    │   │   ├── button, input, dialog, table, form, select, ...
    │   ├── layout/              # project shell
    │   │   ├── AppShell.tsx     # sidebar + outlet + suspense fallback
    │   │   ├── AppSidebar.tsx   # nav (school/classroom/teacher/student)
    │   │   ├── Breadcrumbs.tsx
    │   │   ├── PageSkeleton.tsx # fallback ระหว่าง lazy chunk โหลด
    │   │   ├── RouteErrorBoundary.tsx
    │   │   ├── ThemeProvider.tsx
    │   │   └── ThemeToggle.tsx
    │   └── common/              # project-wide reusable building blocks
    │       ├── DataTable.tsx    # generic table (TanStack Table + shadcn)
    │       ├── FilterBar.tsx    # standardized filter row above table
    │       ├── FormDialog.tsx   # Dialog-based create/edit (used by School/Classroom)
    │       ├── ConfirmDialog.tsx
    │       ├── EmptyState.tsx
    │       └── PageHeader.tsx
    └── features/                # 1 folder ต่อ resource — feature-scoped code
        ├── school/
        │   ├── types.ts         # School, SchoolDetail, SchoolSlim (TS interfaces)
        │   ├── schemas.ts       # zod schema for form (mirrors DRF serializer)
        │   ├── queries.ts       # queryKeys + useSchoolList/Detail/Create/Update/Delete
        │   ├── columns.tsx      # TanStack Table column defs
        │   ├── components/
        │   │   └── SchoolFormDialog.tsx
        │   └── pages/
        │       ├── SchoolListPage.tsx
        │       └── SchoolDetailPage.tsx
        ├── classroom/  # same shape
        ├── teacher/    # + TeacherForm.tsx, ClassroomMultiSelect.tsx (M2M)
        ├── student/    # + StudentForm.tsx, ClassroomSelect.tsx (FK)
        └── board/      # 🎯  drag-and-drop classroom board (no types/schemas — view-only)
            ├── queries.ts    # useBoardData, useBoardAllSchools, useStudentMove(All), useStudentReorder
            ├── pages/BoardPage.tsx
            └── components/
                ├── ClassroomColumn.tsx    # droppable column wrapper
                ├── StudentCard.tsx        # draggable student card
                ├── StudentContextMenu.tsx # right-click → quick move to another classroom
                └── JumpToClassroom.tsx    # Cmd-K palette: jump/scroll to a classroom
```

### ไฟล์ที่สำคัญและบทบาท

| ไฟล์                                                                             | บทบาท                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/main.tsx](src/main.tsx)                                                     | Mount providers ตามลำดับ: Theme → QueryClient → Tooltip → Router → Toaster. **เพียงที่เดียวที่มี providers**                                                                                          |
| [src/router.tsx](src/router.tsx)                                                 | `createBrowserRouter` + `lazy()` ทุก page → แต่ละ feature เป็น chunk แยก. รวม `AppShell` + `RouteErrorBoundary` ระดับ root                                                                            |
| [src/lib/api.ts](src/lib/api.ts)                                                 | Single axios instance อ่าน `VITE_API_URL`. `api.list<T>` unwrap pagination envelope (`results` → `items`). `extractErrorMessage` แปลง DRF error สองรูปแบบ (`{field: [...]}` / `{detail}`) เป็น string |
| [src/lib/query-client.ts](src/lib/query-client.ts)                               | QueryClient ตัวกลาง: `staleTime 30s`, retry policy ที่ skip 4xx (ไม่ retry error ที่เป็น client fault)                                                                                                |
| [src/features/\<x\>/queries.ts](src/features/school/queries.ts)                  | Query key tree + `useXxxList/Detail/Create/Update/Delete` — **single source ของ invalidation** ห้าม inline ใน component                                                                               |
| [src/features/\<x\>/schemas.ts](src/features/school/schemas.ts)                  | zod schema mirror ของ DRF serializer ฝั่ง BE → ใช้ทั้ง form validation และ runtime type infer                                                                                                         |
| [src/features/\<x\>/types.ts](src/features/school/types.ts)                      | TS interface ของ entity (full, detail, slim shape) — match กับ serializer ฝั่ง BE 1:1                                                                                                                 |
| [src/features/\<x\>/columns.tsx](src/features/school/columns.tsx)                | TanStack Table column definitions ใช้กับ `<DataTable>` ตัวเดียวซ้ำทุก resource                                                                                                                        |
| [src/components/common/DataTable.tsx](src/components/common/DataTable.tsx)       | Generic table reusable ใน 4 list page (school/classroom/teacher/student)                                                                                                                              |
| [src/components/layout/AppShell.tsx](src/components/layout/AppShell.tsx)         | Sidebar + breadcrumbs + outlet + Suspense fallback                                                                                                                                                    |
| [src/hooks/useSearchParamsState.ts](src/hooks/useSearchParamsState.ts)           | Sync filter state ↔ URL params (กลับมาที่ link เดิม filter ยังคงอยู่)                                                                                                                                 |
| [components.json](components.json)                                               | shadcn preset config (radix-nova / neutral / alias `@/`) — ใช้ตอน `shadcn add`                                                                                                                        |
| [src/features/board/queries.ts](src/features/board/queries.ts)                   | Board-specific query hooks — fetch all pages (paginate loop), optimistic move + reorder, undo-safe rollback ใน `onError`, invalidate cascade ลง classroom/student/school query caches                 |
| [src/features/board/pages/BoardPage.tsx](src/features/board/pages/BoardPage.tsx) | DnD context, multi-select (Shift/Cmd), batch move via `Promise.allSettled`, cross-school mode, ToastUndo, search debounce, sections view-model unify ทั้ง single/all schools                          |

---

## Feature ที่ implement ครบ (CRUD 4 resources)

ทุก resource ครบ list / detail / create / update / delete + filter ตาม spec ฝั่ง BE:

| Resource      | Routes                                                          | UI pattern                                        |
| ------------- | --------------------------------------------------------------- | ------------------------------------------------- |
| **School**    | `/school`, `/school/:id`                                        | **Dialog** create/edit (form ง่าย 3 field)        |
| **Classroom** | `/classroom`, `/classroom/:id`                                  | **Dialog** create/edit                            |
| **Teacher**   | `/teacher`, `/teacher/new`, `/teacher/:id`, `/teacher/:id/edit` | **Full page** form (มี M2M classroom selector)    |
| **Student**   | `/student`, `/student/new`, `/student/:id`, `/student/:id/edit` | **Full page** form (single classroom FK selector) |
| **Board** 🎯  | `/board`                                                        | **Drag-and-drop board** ครอบ classroom + student  |

เลือก dialog vs full page ตามความซับซ้อนของ form — Teacher/Student มี relation selector ที่ต้อง space ใหญ่กว่า.

### 🎯 Classroom Board (bonus feature)

`/board` — visualize ทุก classroom เป็น column และ student เป็น card ลากย้ายข้ามห้องได้:

- **2 modes:** `single` (เลือก 1 โรงเรียน) / `all` (ทุกโรงเรียน group ตาม school)
- **Drag & drop** ผ่าน `@dnd-kit/core` + `@dnd-kit/sortable`:
  - Cross-column move → PATCH `Student.classroom`
  - Same-column reorder → POST `/classroom/{id}/reorder/` (BE bulk_update `position`)
  - Cross-column drop ลงบน card เป้าหมาย → move + reorder ใน 1 flow
- **Multi-select** Shift+click (range) / Cmd/Ctrl+click (toggle) → batch move ด้วย `Promise.allSettled`
- **Optimistic update** ในทุก mutation + rollback ผ่าน `onMutate`/`onError` ของ react-query
- **Undo toast** หลังทุกการย้าย (single + batch) — ใส่ guard ไม่ให้ undo ของ undo ติด loop
- **Search filter** กรองในทุก column (debounced 200ms) — columns ยังคงอยู่แม้ตัวเลือกว่าง
- **Jump-to-classroom** Cmd-K palette → search ตาม year/room + school abbrev
- **Right-click context menu** ที่ card → quick move ไป classroom อื่น
- **Cross-school drag** ในโหมด `all` — ลากนักเรียนข้าม school ได้ (เพราะ BE จัดให้ Student.classroom เป็น FK อิสระอยู่แล้ว)
- **URL-as-state** — `?school=&q=&mode=` sync ผ่าน `useSearchParamsState` (share link/refresh state ยังอยู่)

Query layer ฉลาด: `fetchAll<T>()` loop pagination ของ BE (`PAGE_SIZE=20`) จน `next == null` → fetch ครบทุก row ในการคลิกครั้งเดียว. ดู [features/board/queries.ts](src/features/board/queries.ts).

### Filter ครอบทุก field ที่ BE รองรับ

| Resource  | Filters ที่ทำใน UI                                       |
| --------- | -------------------------------------------------------- |
| School    | `name` (debounced search input)                          |
| Classroom | `school` (select dropdown)                               |
| Teacher   | `school`, `classroom`, `firstname`, `lastname`, `gender` |
| Student   | `school`, `classroom`, `firstname`, `lastname`, `gender` |

ทุก filter sync กับ URL ผ่าน [`useSearchParamsState`](src/hooks/useSearchParamsState.ts) → reload หรือ share link แล้ว filter ยังอยู่.

---

## ส่วนที่ทำเพิ่ม

โจทย์ [api_exam.md](../server/api_exam.md) ไม่ได้บังคับให้ทำ FE เลย

### 🔹 1. Feature-scoped architecture (ไม่ใช่ technical layering)

แยก folder ตาม **domain** (`features/school/`, `features/teacher/`...) ไม่ใช่ตาม technical role (`/services/`, `/components/`, `/types/`). ผลที่ได้:

- ไฟล์ที่ทำงานด้วยกันอยู่ใกล้กัน → grep + navigate ง่าย
- ลบ feature ทั้งก้อนจบใน 1 folder
- Test/refactor ของ school ไม่กระทบ teacher

### 🔹 2. React Query — query key tree + invalidation pattern

ทุก `features/<x>/queries.ts` export `xxxKeys` object ([school/queries.ts:15-19](src/features/school/queries.ts#L15-L19)) เป็น **single source of truth** สำหรับ key:

```ts
export const schoolKeys = {
  all: ["schools"] as const,
  list: (filters?) => ["schools", "list", filters ?? {}] as const,
  detail: (id) => ["schools", "detail", id] as const,
};
```

- `onSuccess` ของ mutation invalidate ด้วย key ที่ derive จาก tree นี้ — ไม่มีโอกาส typo
- `keepPreviousData: keepPreviousData` ทำให้ pagination/filter เปลี่ยนไม่กระตุก
- `setQueryData(detail(id), data)` หลัง update → detail page เด้งข้อมูลใหม่ทันที (ไม่ต้องรอ refetch)

### 🔹 3. Single axios layer + DRF error normalizer

[`lib/api.ts`](src/lib/api.ts) มี **1 axios instance** ในทั้งโปรเจกต์ — `api.list<T>()` unwrap `{count, next, results}` envelope ให้อัตโนมัติ component ไม่ต้องรู้ว่า BE pagination มี shape อะไร.

[`extractErrorMessage()`](src/lib/api.ts#L57-L71) handle 2 รูปแบบ error ของ DRF (`{detail}` + `{field: [...]}`) → component แค่ `toast.error(extractErrorMessage(err))` ที่เดียว.

### 🔹 4. Schema-driven forms (zod ↔ react-hook-form)

ทุก feature มี `schemas.ts` ที่ export zod schema → `z.infer` ออกมาเป็น TS type → ใช้ทั้ง:

- Form validation (`resolver: zodResolver(schema)`)
- Type ของ mutation body
- Single source ของ field constraints

```ts
export const schoolSchema = z.object({
  name: z.string().min(1, "Required").max(200),
  abbreviation: z.string().min(1, "Required").max(20),
  address: z.string().max(500),
});
export type SchoolFormValues = z.infer<typeof schoolSchema>;
```

**Mirror DRF serializer 1:1** ([clean-code-reuse.md §4.1](.claude/rules/clean-code-reuse.md)) — ใช้ `snake_case` ทั้ง FE/BE ห้ามทำ converter ([§4.2](.claude/rules/clean-code-reuse.md)).

### 🔹 5. Code splitting — 1 chunk ต่อ feature

[`router.tsx`](src/router.tsx#L9-L44) ใช้ `lazy()` ทุก page → vite build แยก chunk ต่อ feature. โหลดหน้า School ไม่ดึง bundle ของ Teacher มาด้วย. `<PageSkeleton>` เป็น Suspense fallback ใน `AppShell`.

### 🔹 6. Generic `<DataTable>` + per-feature `columns.tsx`

หน้า list 4 resource ใช้ component table ตัวเดียว ([`common/DataTable.tsx`](src/components/common/DataTable.tsx)) รับ `columns` + `data` + `onRowClick` แทนเขียน 4 ตาราง. Column definition แยกตาม feature ([`features/<x>/columns.tsx`](src/features/school/columns.tsx)).

### 🔹 7. URL-as-state (filters ↔ search params)

[`useSearchParamsState`](src/hooks/useSearchParamsState.ts) sync filter state กับ URL — empty value drop จาก URL อัตโนมัติ (กัน DRF ตี `?name=` เป็น empty string lookup). ผล: refresh แล้ว filter ยังอยู่, share link ได้, browser back/forward ทำงานเหมือนหน้าใหม่.

### 🔹 8. QueryClient ที่ tune ให้เข้ากับ admin UI

[`query-client.ts`](src/lib/query-client.ts):

- `staleTime: 30s` — list endpoint ไม่ hammer BE ตอน navigate ไป-กลับ
- Retry skip 4xx — error เป็น client fault ไม่ค่า retry
- `mutations.retry: 0` — destructive action ไม่ retry อัตโนมัติ

### 🔹 9. Theme system (light/dark/system)

`ThemeProvider` ([components/layout/ThemeProvider.tsx](src/components/layout/ThemeProvider.tsx)) wrap ด้วย `next-themes` + `ThemeToggle` ใน sidebar. ใช้ Tailwind v4 `@theme` tokens + CSS variables ใน [`index.css`](src/index.css) → toggle ทำงานทั้ง custom และ shadcn primitive.

### 🔹 10. Type-safe FE↔BE contract

ทุก entity มี TS type ([`types.ts`](src/features/school/types.ts)) ที่ map กับ serializer ฝั่ง BE 1:1 — รวม **slim** shape สำหรับ nested context. ใช้ `snake_case` ตรงตาม API ไม่มี converter.

### 🔹 11. Lint + TypeScript strict + flat ESLint config

`tsc -b` ก่อน `vite build` → fail fast ถ้ามี type error. ESLint flat config + react-hooks rules ([eslint.config.js](eslint.config.js)).

### 🔹 12. Misc UX polish

- `<Breadcrumbs>` derived จาก route → ไม่ต้อง hardcode ต่อ page
- Sidebar collapsible (mobile responsive ผ่าน `use-mobile`)
- Toast หลัง mutate (success + error) ด้วย `sonner`
- `<EmptyState>` แสดงเมื่อ list ว่าง (ไม่ใช่ blank screen)
- `<ConfirmDialog>` ก่อน delete (ป้องกัน mis-click)
- `<RouteErrorBoundary>` catch error ของ lazy chunk + route loader

---

## Environment

```ini
# .env (gitignored — copy จาก .env.example)
VITE_API_URL=http://localhost:8000/api/v1
```

Vite อ่านเฉพาะตัวที่ขึ้นต้น `VITE_` เท่านั้น
