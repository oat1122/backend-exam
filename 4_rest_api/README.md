# 4_rest_api — Django REST API Exam

โจทย์: พัฒนา REST API สำหรับเก็บข้อมูล **โรงเรียน + บุคลากร (ครู, นักเรียน)** ด้วย **Django REST Framework** โดยต้องใช้ทั้ง `serializer` และ filter ด้วย `django_filter` — [โจทย์ต้นฉบับ](server/api_exam.md).

```
4_rest_api/
├── server/  →  Django backend (ส่วนที่ถูกให้คะแนนตามโจทย์)
└── client/  →  React + Vite admin UI (bonus — โจทย์ไม่ได้บังคับ)
```

| Folder               | Stack                                                          | Run                                    | README                               |
| -------------------- | -------------------------------------------------------------- | -------------------------------------- | ------------------------------------ |
| [`server/`](server/) | Django 5 + DRF + django_filter + SQLite + UUIDv7               | `python manage.py runserver` (`:8000`) | [server/README.md](server/README.md) |
| [`client/`](client/) | React 19 + Vite 8 + TS + react-query + zod + shadcn + @dnd-kit | `npm run dev` (`:5173`)                | [client/README.md](client/README.md) |

---

## Quick start (รันทั้งสองตัวพร้อมกัน)

**Terminal 1 — server:**

```powershell
cd server
pip install -r requirements.txt
python manage.py migrate
python manage.py seed             # (เลือก) seed ข้อมูลตัวอย่างภาษาไทย
python manage.py runserver        # http://localhost:8000
```

**Terminal 2 — client:**

```powershell
cd client
npm install
cp .env.example .env
npm run dev                       # http://localhost:5173
```

CORS ฝั่ง BE allow origin `localhost:5173` แล้ว — ไม่ต้อง config เพิ่ม. ไม่ต้อง `createsuperuser` — ทุก API endpoint เปิด public (`AllowAny`).

---

## Server — ตรงตามโจทย์ครบ ([api_exam.md](server/api_exam.md))

### Domain model (4 entities)

| Entity        | Fields                            | Relationship        |
| ------------- | --------------------------------- | ------------------- |
| **School**    | `name`, `abbreviation`, `address` | —                   |
| **Classroom** | `year`, `room`                    | **FK** → School     |
| **Teacher**   | `firstname`, `lastname`, `gender` | **M2M** ↔ Classroom |
| **Student**   | `firstname`, `lastname`, `gender` | **FK** → Classroom  |

### API endpoints — CRUD ครบทุก resource

| Endpoint             | List filters                                             | Detail extras                                       |
| -------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| `/api/v1/school/`    | `name`                                                   | `classroom_count`, `teacher_count`, `student_count` |
| `/api/v1/classroom/` | `school`                                                 | `teachers` list, `students` list, nested `school`   |
| `/api/v1/teacher/`   | `school`, `classroom`, `firstname`, `lastname`, `gender` | `classrooms` list (พร้อม school nested)             |
| `/api/v1/student/`   | `school`, `classroom`, `firstname`, `lastname`, `gender` | `classroom` (nested พร้อม school)                   |

### เครื่องมือที่โจทย์บังคับ

- ✅ **DRF Serializer** ทุก resource (list / detail / slim) ใน [serializers.py](server/apis/serializers.py)
- ✅ **`django_filter` FilterSet** ทุก resource ใน [filters.py](server/apis/filters.py)

### Custom endpoint (bonus — รองรับ Classroom Board ฝั่ง FE)

| Endpoint                               | Body                             | หน้าที่                                                                                                                                            |
| -------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/classroom/{id}/reorder/` | `{ "student_ids": [<uuid>...] }` | Bulk-set `Student.position` ตาม index ใน array (1 query ผ่าน `bulk_update`). Validate set match exactly — กัน stale client / cross-classroom write |

---

## ส่วนที่ทำเพิ่ม — เน้น best practices (ทั้ง BE + FE)

### Backend (ดูเต็มที่ [server/README.md](server/README.md))

| #   | หัวข้อ                                                                                                                                             | สรุปสั้น                                                                                                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **N+1 prevention + Query budget tests**                                                                                                            | `select_related`/`prefetch_related`/`annotate` ทุก viewset + `assertNumQueries` lock ใน test (2/2/4/2 queries ต่อ list endpoint) |
| 2   | **UUIDv7 primary keys**                                                                                                                            | กัน enumeration + time-ordered + พร้อม migrate Postgres                                                                          |
| 3   | **Abstract `BaseModel`**                                                                                                                           | UUID PK + timestamps แชร์ทั้ง 4 model                                                                                            |
| 4   | **Reusable building blocks**                                                                                                                       | `Gender` TextChoices, `SchoolQuerySet.with_counts()`, `PersonFilterMixin`, slim serializers                                      |
| 5   | **List vs Detail serializer แยก** ผ่าน inheritance + `get_serializer_class()`                                                                      |
| 6   | **`db_index=True`** บน firstname/lastname/gender (filter hot path)                                                                                 |
| 7   | **`UniqueConstraint(school, year, room)`** บน Classroom ระดับ DB                                                                                   |
| 8   | **41 tests** ครอบ CRUD + filter + computed + nested + M2M distinct + N+1 budget + reorder action                                                   |
| 9   | **CORS + env-based config** (`python-dotenv` โหลด `.env`)                                                                                          |
| 10  | **Pagination เปิด default** (`PageNumberPagination`, page_size=20)                                                                                 |
| 11  | **`Student.position` + reorder action** — รองรับ Classroom Board ฝั่ง FE (read-only ในปกติ, update เฉพาะผ่าน custom action ที่ validate set match) |
| 12  | **`seed` management command** — bulk-create ข้อมูลตัวอย่างภาษาไทย (4 โรงเรียน × 12 ห้อง × 8 นักเรียน + ครู) ผ่าน `bulk_create` ทั้งหมด             |

### Frontend (ดูเต็มที่ [client/README.md](client/README.md))

ทั้ง client ถือเป็น bonus เพราะโจทย์ไม่ได้บังคับ FE. Highlights:

| #   | หัวข้อ                                                                                                 | สรุปสั้น                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| 1   | **Feature-scoped architecture**                                                                        | แยกตาม domain (`features/school/`, `features/teacher/`...) ไม่ใช่ technical layer        |
| 2   | **React Query — query key tree**                                                                       | Single source ของ invalidation ใน `features/<x>/queries.ts`                              |
| 3   | **Single axios layer + DRF error normalizer**                                                          | `api.list<T>` unwrap pagination, `extractErrorMessage` handle 2 รูปแบบของ DRF error      |
| 4   | **Schema-driven forms**                                                                                | zod schema mirror ของ DRF serializer 1:1 — ใช้ทั้ง form validation + TS type infer       |
| 5   | **Code splitting**                                                                                     | `lazy()` ทุก page → 1 chunk ต่อ feature                                                  |
| 6   | **Generic `<DataTable>`** + per-feature `columns.tsx` (ใช้ซ้ำ 4 list page)                             |
| 7   | **URL-as-state**                                                                                       | filter sync กับ search params ผ่าน `useSearchParamsState` — share link + reload คง state |
| 8   | **QueryClient tuned** — `staleTime 30s`, skip retry 4xx, no mutation retry                             |
| 9   | **Light/Dark/System theme** ผ่าน `next-themes` + Tailwind v4 `@theme` tokens                           |
| 10  | **Type-safe FE↔BE contract** — `snake_case` ตรง spec ไม่มี converter                                   |
| 11  | **UX polish** — breadcrumbs, empty state, confirm dialog, error boundary, toast                        |
| 12  | **Strict TypeScript + flat ESLint** — `tsc -b` ก่อน build (fail fast)                                  |
| 13  | **🎯 Classroom Board** (`/board`) — drag-and-drop ที่ครอบ resource หลายตัวพร้อมกัน. รายละเอียดด้านล่าง |

### 🎯 Classroom Board

[`src/features/board/`](client/src/features/board/) — visualize ทุก classroom เป็น column และ student เป็น draggable card. ใช้ `@dnd-kit/core` + `@dnd-kit/sortable`. Highlights:

- **2 modes:** `single` (1 โรงเรียน) / `all` (ทุกโรงเรียน group ตาม school) — cross-school drag ก็ทำได้
- **Drag actions:** cross-column move (PATCH `student.classroom`) + same-column reorder (POST `/classroom/{id}/reorder/`) + drop ลง card → move + reorder รวด
- **Multi-select** Shift+click / Cmd+click → batch move ด้วย `Promise.allSettled`
- **Optimistic update + rollback** ผ่าน `onMutate`/`onError` ของ react-query — UI ไม่กระตุก, error รีคืนสภาพ
- **Undo toast** หลังย้าย — มี guard กัน undo loop
- **Search** debounced + **Jump-to-classroom** Cmd-K palette + **right-click context menu** ที่ card
- **`fetchAll<T>()`** ใน [board/queries.ts](client/src/features/board/queries.ts) loop pagination ของ BE จนหมด → board เห็นทุก row ในการคลิกครั้งเดียว
- **URL-as-state** — `?school=&q=&mode=` (share link/refresh state คงอยู่)

ฝั่ง BE รองรับด้วย:

- `Student.position` field ([server/apis/models.py:88](server/apis/models.py#L88)) + Meta ordering `["classroom", "position", "created_at"]`
- `POST /api/v1/classroom/{id}/reorder/` action ([server/apis/views/v1/classroom.py:26-66](server/apis/views/v1/classroom.py#L26-L66)) — bulk_update + set validation
- Migration 0002 มี `RunPython` backfill `position` ตาม `created_at`

---

## ผลการทดสอบ Backend

```
$ python manage.py test apis
Ran 41 tests in 0.242s
OK
```

ไม่มี warning, ไม่มี error. ครอบ CRUD ทุก resource + filter ทุก field + N+1 query budget + M2M `distinct` edge case + classroom reorder action (happy path / missing student / cross-classroom student / invalid body).

---
