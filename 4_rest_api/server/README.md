# Server — Django REST API (Part 4)

REST API สำหรับเก็บข้อมูลโรงเรียน ครู และนักเรียน ตามโจทย์ใน [api_exam.md](api_exam.md). พัฒนาด้วย **Django 5.0 + Django REST Framework + django_filter** ตามที่โจทย์บังคับ.

## Quick start

```powershell
# จาก server/
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
python manage.py test apis        # รัน test ทั้งหมด (41 tests)
python manage.py seed             # seed ข้อมูลตัวอย่าง (โรงเรียน/ห้อง/ครู/นักเรียน ภาษาไทย)
python manage.py seed --clear     # ล้างข้อมูลก่อน seed
```

Server รันที่ `http://localhost:8000`, API mount ที่ `/api/v1/`. ไม่ต้อง `createsuperuser` — ทุก endpoint เปิด public (`AllowAny`).

---

## โครงสร้างไฟล์ และหน้าที่

```
server/
├── api_exam.md                  # โจทย์ต้นฉบับ
├── manage.py                    # Django CLI entry
├── requirements.txt             # pinned deps
├── db.sqlite3                   # SQLite DB (auto-create จาก migrate)
├── exam_app/                    # Django project (settings, root urls, wsgi)
│   ├── settings.py              # DRF defaults, CORS, pagination, env loader
│   └── urls.py                  # mount /api/v1/ → apis.urls
└── apis/                        # Django app — โค้ดทั้งหมดอยู่ที่นี่
    ├── models.py                # 4 entities + Gender + SchoolQuerySet (Student มี position field)
    ├── serializers.py           # list/detail/slim serializers
    ├── filters.py               # FilterSet ต่อ resource
    ├── urls.py                  # DefaultRouter register 4 viewsets
    ├── tests.py                 # 41 tests (CRUD + filters + N+1 budget + reorder action)
    ├── admin.py                 # (default, ไม่ได้ใช้ใน exam scope)
    ├── apps.py                  # AppConfig
    ├── management/commands/
    │   └── seed.py              # bonus: bulk-create ข้อมูลตัวอย่าง (ภาษาไทย)
    ├── migrations/
    │   ├── 0001_initial.py      # initial schema
    │   └── 0002_alter_student_options_student_position.py  # เพิ่ม Student.position + backfill
    └── views/v1/                # 1 ไฟล์ต่อ resource ตาม skeleton เดิม
        ├── school.py            # SchoolViewSet
        ├── classroom.py         # ClassroomViewSet
        ├── teacher.py           # TeacherViewSet
        └── student.py           # StudentViewSet
```

### ไฟล์ที่สำคัญและบทบาท

| ไฟล์                                         | บทบาท                                                                                                                                                                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [apis/models.py](apis/models.py)             | นิยาม 4 entity (School, Classroom, Teacher, Student) + `BaseModel` abstract (UUIDv7 PK + timestamps) + `Gender` TextChoices + `SchoolQuerySet.with_counts()` สำหรับ annotate aggregate counts                                                                                   |
| [apis/serializers.py](apis/serializers.py)   | แยก list / detail / slim serializer ต่อ resource. **List** = field พื้นฐาน. **Detail** = extra fields ตามโจทย์ (counts, nested lists). **Slim** = ใช้ nested กัน payload บวม                                                                                                    |
| [apis/filters.py](apis/filters.py)           | `FilterSet` ต่อ resource ที่ map URL query params → ORM lookup. รวม cross-relation lookup (`classrooms__school`, `classroom__school`) และ `PersonFilterMixin` reuse ระหว่าง Teacher/Student                                                                                     |
| [apis/views/v1/\*.py](apis/views/v1/)        | `ModelViewSet` ต่อ resource. Override `get_queryset()` ใส่ `select_related` / `prefetch_related` / annotate กัน N+1, และ `get_serializer_class()` แยก list vs retrieve. **[classroom.py](apis/views/v1/classroom.py) มี `reorder` `@action`** สำหรับ bulk-set student positions |
| [apis/urls.py](apis/urls.py)                 | `DefaultRouter` register ทั้ง 4 viewset ใต้ namespace `v1`                                                                                                                                                                                                                      |
| [apis/tests.py](apis/tests.py)               | 37 test ครอบ CRUD ทุก resource, filter ทุก field, computed fields, nested fields, และ **N+1 query budget** ด้วย `assertNumQueries`                                                                                                                                              |
| [exam_app/settings.py](exam_app/settings.py) | DRF config: `AllowAny`, `DjangoFilterBackend` เป็น default, `PageNumberPagination` (page_size=20), CORS allowed origins via env, SQLite                                                                                                                                         |
| [exam_app/urls.py](exam_app/urls.py)         | Project urlconf — mount apis ที่ `/api/v1/`                                                                                                                                                                                                                                     |

---

## ความครบของโจทย์ ([api_exam.md](api_exam.md))

### 1. Data model

| Entity        | Fields                            | Relationship        |
| ------------- | --------------------------------- | ------------------- |
| **School**    | `name`, `abbreviation`, `address` | —                   |
| **Classroom** | `year`, `room`                    | **FK** → School     |
| **Teacher**   | `firstname`, `lastname`, `gender` | **M2M** ↔ Classroom |
| **Student**   | `firstname`, `lastname`, `gender` | **FK** → Classroom  |

✅ ครูคนเดียวอยู่ได้หลายห้อง / ห้องเดียวมีครูได้หลายคน → `ManyToManyField` ([models.py:67-71](apis/models.py#L67-L71))
✅ นักเรียน 1 คนอยู่ได้ห้องเดียว / ห้องเดียวมีนักเรียนหลายคน → `ForeignKey` ([models.py:81-85](apis/models.py#L81-L85))

### 2. API endpoints

ทุก resource มี CRUD ครบ (create / list / retrieve / update / partial-update / delete) ผ่าน `ModelViewSet` + `DefaultRouter`.

| Endpoint                                   | List filters                                             | Detail extras                                          |
| ------------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------ |
| `GET/POST /api/v1/school/`                 | `name` (icontains)                                       | —                                                      |
| `GET/PATCH/DELETE /api/v1/school/{id}/`    | —                                                        | ✅ `classroom_count`, `teacher_count`, `student_count` |
| `GET/POST /api/v1/classroom/`              | `school`                                                 | —                                                      |
| `GET/PATCH/DELETE /api/v1/classroom/{id}/` | —                                                        | ✅ `teachers` list, `students` list, nested `school`   |
| `GET/POST /api/v1/teacher/`                | `school`, `classroom`, `firstname`, `lastname`, `gender` | —                                                      |
| `GET/PATCH/DELETE /api/v1/teacher/{id}/`   | —                                                        | ✅ `classrooms` list (พร้อม school nested)             |
| `GET/POST /api/v1/student/`                | `school`, `classroom`, `firstname`, `lastname`, `gender` | —                                                      |
| `GET/PATCH/DELETE /api/v1/student/{id}/`   | —                                                        | ✅ `classroom` (nested พร้อม school)                   |

### 3. เครื่องมือที่โจทย์บังคับ

- ✅ **DRF Serializer** ทุก resource (list / detail / slim) ([serializers.py](apis/serializers.py))
- ✅ **`django_filter` FilterSet** ทุก resource ([filters.py](apis/filters.py)) — ตั้งเป็น `DEFAULT_FILTER_BACKENDS` ใน [settings.py:87-89](exam_app/settings.py#L87-L89) จึงไม่ต้องประกาศ `filter_backends` ต่อ viewset

### 4. Custom endpoint (bonus)

| Endpoint                               | Body                             | หน้าที่                                                                                                                                     |
| -------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/classroom/{id}/reorder/` | `{ "student_ids": [<uuid>...] }` | Bulk-set `Student.position` ตาม index ใน array. Validate set match exactly (no missing, no extras) กัน stale client / cross-classroom write |

รองรับ feature **Classroom Board** ฝั่ง FE ([client/src/features/board](../client/src/features/board)) สำหรับ drag-and-drop reordering.

---

## ส่วนที่ทำเพิ่ม (เกินโจทย์ — ด้าน best practices)

โจทย์ไม่บังคับ แต่ทำเพิ่มเพื่อให้ตรงเกณฑ์ตัดสิน "code structure" และ "best practices":

### 🔹 1. N+1 prevention + Query budget tests

ทุก viewset override `get_queryset()` ใส่ `select_related` / `prefetch_related` / annotate เพื่อกัน N+1:

| Resource  | Optimization                                                            | Query count (list)     |
| --------- | ----------------------------------------------------------------------- | ---------------------- |
| School    | `annotate(Count, distinct=True)` 3 counts                               | **2** (COUNT + SELECT) |
| Classroom | `select_related("school")` + conditional `prefetch_related` บน retrieve | **2**                  |
| Teacher   | `prefetch_related("classrooms__school")` + `distinct()`                 | **4**                  |
| Student   | `select_related("classroom__school")`                                   | **2**                  |

Lock ไว้ด้วย `assertNumQueries` ใน [tests.py:248-269](apis/tests.py#L248-L269) — ถ้าใครเพิ่ม serializer field ที่สร้าง N+1 ในอนาคต test แตกทันที.

### 🔹 2. UUIDv7 primary keys

ใช้ `UUIDField(default=uuid7)` แทน `BigAutoField` ทุก resource ([models.py:7](apis/models.py#L7)):

- กัน enumeration (`/school/1/` → `/school/2/` เดาได้, UUID เดาไม่ได้)
- UUIDv7 มี time-ordered prefix → sortable by creation order "ฟรี"
- พร้อม migrate ไป Postgres โดยไม่เปลี่ยน id scheme
- รวมศูนย์ใน `BaseModel` abstract → เปลี่ยน UUID version แก้ที่เดียว

### 🔹 3. Abstract `BaseModel` + reusable building blocks

หลีกเลี่ยง copy-paste:

- **`BaseModel`** ([models.py:6-13](apis/models.py#L6-L13)) — UUID PK + `created_at` + `updated_at` + default ordering, inherit ทั้ง 4 model
- **`Gender` TextChoices** ([models.py:16-18](apis/models.py#L16-L18)) — ใช้ร่วม Teacher/Student
- **`SchoolQuerySet.with_counts()`** ([models.py:21-27](apis/models.py#L21-L27)) — custom QuerySet method ใช้แทน copy `annotate(...)` ลง viewset
- **`PersonFilterMixin`** ([filters.py:22-24](apis/filters.py#L22-L24)) — reuse firstname/lastname filter ระหว่าง TeacherFilter / StudentFilter
- **Slim serializers** ([serializers.py:9-32](apis/serializers.py#L9-L32)) — ใช้ซ้ำใน nested fields, ลด payload size

### 🔹 4. List vs Detail serializer แยกชัด

โจทย์บอก "in detail want to know …" → detail ต้องมี field พิเศษ. แยกชั้นด้วย inheritance + `get_serializer_class()`:

```python
class SchoolDetailSerializer(SchoolSerializer):       # inherit list serializer
    classroom_count = serializers.IntegerField(read_only=True)
    teacher_count = serializers.IntegerField(read_only=True)
    student_count = serializers.IntegerField(read_only=True)
```

Counts ใช้ `IntegerField` อ่านจาก `annotate` (ไม่ใช้ `SerializerMethodField` ที่ทำ N+1).

### 🔹 5. `db_index=True` บน filter fields

`firstname`, `lastname`, `gender` ([models.py:64-66,78-80](apis/models.py)) มี index — filter ทั้ง 3 field เป็น hot path.

### 🔹 6. `UniqueConstraint` บน Classroom

`(school, year, room)` unique ต่อ school ([models.py:52-57](apis/models.py#L52-L57)) — กัน duplicate ที่ระดับ DB ไม่ใช่แค่ app layer.

### 🔹 7. Test coverage ครบ

41 tests ใน [apis/tests.py](apis/tests.py) ครอบ:

- ✅ CRUD ครบทุก resource (5 actions × 4 resources)
- ✅ Filter ทุก field (รวม case-insensitive + combined filter)
- ✅ Computed fields (`classroom_count`, etc.)
- ✅ Nested fields (Classroom detail's teachers/students, Teacher detail's classrooms with school, Student detail's classroom with school)
- ✅ Edge case ของ M2M `distinct` — teacher ที่อยู่ 2 classrooms ในโรงเรียนเดียวกันต้องนับเป็น 1 ตัว
- ✅ N+1 query budget
- ✅ **Classroom reorder action** — happy path + missing student + cross-classroom student + invalid body (400)

Shared fixture ผ่าน `setUpTestData` ([tests.py:19-34](apis/tests.py#L19-L34)) — สร้าง object ตัวอย่างครั้งเดียวต่อ test class (เร็วกว่า `setUp`).

### 🔹 8. CORS + env-based config (สำหรับเชื่อม FE)

[settings.py:71-73](exam_app/settings.py#L71-L73) เปิด CORS รับจาก `http://localhost:5173` (Vite dev) ผ่าน `django-cors-headers`. รองรับ override ผ่าน env var `CORS_ALLOWED_ORIGINS` — เพราะ part 4 มี React client ใน [`../client/`](../client/) ด้วย.

`SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` อ่านจาก env (`.env` ผ่าน `python-dotenv`) — พร้อม deploy โดยไม่ต้องแก้ settings.

### 🔹 9. Pagination เปิด default

`PageNumberPagination` + `PAGE_SIZE=20` ([settings.py:90-91](exam_app/settings.py#L90-L91)) — ทุก list endpoint คืน envelope `{count, next, previous, results}` ไม่แตกเมื่อข้อมูลโต.

### 🔹 10. โครงไฟล์ตาม skeleton เดิม

ไม่ยุบ `views/v1/{resource}.py` รวมเป็นไฟล์เดียว, แยก `serializers.py` / `filters.py` / `urls.py`

### 🔹 11. Student `position` field + reorder action

[models.py:88](apis/models.py#L88) เพิ่ม `position = PositiveIntegerField(default=0, db_index=True)` + Meta `ordering = ["classroom", "position", "created_at"]` เพื่อรองรับ drag-and-drop board ฝั่ง FE.

- **Read-only ในปกติ** ([serializers.py:117](apis/serializers.py#L117)) — ป้องกัน client เซ็ตค่าตรง ๆ ผ่าน CRUD ปกติ
- **Update เฉพาะผ่าน reorder action** ([views/v1/classroom.py:26-66](apis/views/v1/classroom.py#L26-L66)) ที่ validate set match ก่อน + `bulk_update` (1 query)
- Migration 0002 ([migrations/0002_alter_student_options_student_position.py](apis/migrations/0002_alter_student_options_student_position.py)) มี `RunPython` backfill — initial position ของแต่ละ classroom = rank ตาม `created_at`

### 🔹 12. `seed` management command

[management/commands/seed.py](apis/management/commands/seed.py) — สร้างข้อมูลตัวอย่างภาษาไทย (โรงเรียนจริง 4 แห่ง, 48 ห้อง, ~40 ครู, ~384 นักเรียน) ผ่าน `bulk_create` ทั้งหมด ([be-performance.md §7](../.claude/rules/be-performance.md)). รองรับ flags: `--clear`, `--seed`, `--students-per-classroom`, `--teachers-per-school`.

---

## Dependencies

ดู [requirements.txt](requirements.txt) — pinned:

| Package                       | Why                                           |
| ----------------------------- | --------------------------------------------- |
| `Django==5.0.4`               | Web framework                                 |
| `djangorestframework==3.15.1` | REST API toolkit (โจทย์บังคับ)                |
| `django-filter==24.2`         | FilterSet (โจทย์บังคับ)                       |
| `django-cors-headers==4.4.0`  | CORS สำหรับ FE                                |
| `python-dotenv==1.0.1`        | โหลด `.env`                                   |
| `uuid6==2024.7.10`            | UUIDv7 generator (ไม่มีใน stdlib Python 3.10) |

---

## ผลการทดสอบ

```
$ python manage.py test apis
Creating test database for alias 'default'...
Found 41 test(s).
System check identified no issues (0 silenced).
.........................................
----------------------------------------------------------------------
Ran 41 tests in 0.242s

OK
```
