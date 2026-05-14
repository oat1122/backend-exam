# Database Indexing — ข้อดีและข้อจำกัด

## Response Section

### 1. ภาพรวม

**Database Index** คือโครงสร้างข้อมูลเสริมที่ database เก็บไว้คู่กับ table เพื่อใช้ "ค้นหา row ได้เร็วขึ้น" — เปรียบเหมือนสารบัญหรือ index ท้ายเล่มหนังสือ แทนที่จะอ่านทั้งเล่มเพื่อหาคำว่า "transaction" ก็เปิดสารบัญตัว T แล้วกระโดดไปหน้านั้นเลย

โครงสร้างที่นิยมที่สุดคือ **B-tree** (balanced tree) — มี complexity ในการค้นหาเป็น O(log n) เทียบกับ full table scan ที่เป็น O(n)

ตัวอย่างเข้าใจง่าย: table มี 10 ล้าน rows
- **ไม่มี index** → query `WHERE email = 'x@y.com'` ต้องอ่านทุก row → ~10 ล้าน operations
- **มี B-tree index** → ~23 operations (log₂ 10,000,000 ≈ 23)

---

### 2. ข้อดีของการทำ Indexing

#### 2.1 เร่ง SELECT query แบบก้าวกระโดด

จุดที่ index เร่งความเร็วได้ดี:
- **Equality search** — `WHERE id = 100`
- **Range query** — `WHERE created_at BETWEEN ... AND ...`
- **Sorting** — `ORDER BY created_at DESC` (ถ้า index มีอยู่แล้วก็ไม่ต้อง sort ใหม่)
- **JOIN** — index บน FK column ทำให้ join เร็วขึ้นมาก
- **MIN / MAX** — เปิดดู leaf node แรก/สุดท้ายของ B-tree ได้คำตอบทันที

#### 2.2 บังคับ Uniqueness

`UNIQUE INDEX` ใช้บังคับว่าค่าใน column ห้ามซ้ำ — เป็นทั้ง constraint และ index ในตัวเดียว เช่น `email`, `username`

#### 2.3 รองรับ Foreign Key อย่างมีประสิทธิภาพ

FK column ส่วนใหญ่ควรมี index เพราะ:
- ตอน `JOIN` หรือ `WHERE child.parent_id = ?` ใช้ index ได้
- ตอน DELETE parent → DB ต้องเช็คว่ามี child อ้างถึงไหม → ถ้าไม่มี index จะ scan ทั้ง table

> MySQL InnoDB สร้าง index ให้ FK อัตโนมัติ; PostgreSQL **ไม่สร้างให้** ต้องสร้างเอง

#### 2.4 Covering Index — ดึงข้อมูลจาก index ได้เลย

ถ้า query ต้องการเฉพาะ column ที่อยู่ใน index → DB อ่านจาก index พอ ไม่ต้องไป fetch row จริงจาก heap (เรียกว่า **index-only scan**)

```sql
-- index มี (status, user_id) → query นี้ไม่ต้องแตะ table เลย
CREATE INDEX ix_orders_status_user ON orders (status, user_id);
SELECT user_id FROM orders WHERE status = 'paid';
```

#### 2.5 ลด lock contention ในบาง workload

Query ที่เร็วขึ้น → ถือ lock สั้นลง → throughput ของระบบโดยรวมดีขึ้น โดยเฉพาะใน OLTP workload

---

### 3. ข้อจำกัดและข้อเสียของ Indexing

#### 3.1 Write จะช้าลง (สำคัญที่สุด)

ทุก `INSERT` / `UPDATE` / `DELETE` ต้องอัปเดต **ทุก index** ที่เกี่ยวข้อง:
- INSERT 1 row + table มี 5 indexes → DB ต้องเขียน 6 ที่ (table + 5 index)
- UPDATE column ที่ถูก index → ต้องอัปเดต index ตามด้วย
- Write-heavy workload (logging, IoT, real-time analytics) ที่มี index เยอะเกินจำเป็น → throughput ตก

**Rule of thumb:** ทุก index ที่เพิ่มมี cost — ต้องคุ้มกับ query ที่ใช้

#### 3.2 กิน Storage และ Memory

- Index B-tree ทั่วไปกิน 10-30% ของขนาด table; ถ้ามีหลาย index รวมกัน **อาจใหญ่กว่า table เอง**
- Index ที่ใช้บ่อยควรอยู่ใน RAM (buffer pool / shared_buffers) → กิน memory เพิ่ม
- บน cloud DB (AWS RDS, Aurora) — storage และ memory = ค่าใช้จ่ายเพิ่มโดยตรง

#### 3.3 Maintenance Overhead

- **Index bloat / fragmentation** — โดยเฉพาะ PostgreSQL ที่ใช้ MVCC, dead tuples ยังอยู่ใน index จนกว่าจะ VACUUM
- ต้อง `REINDEX` / `VACUUM` periodic — เป็น I/O หนัก
- ใน MySQL InnoDB ก็มี fragmentation ต้อง `OPTIMIZE TABLE` เป็นครั้งคราว

#### 3.4 Index ที่สร้างผิดหรือไม่มีใครใช้ = ภาระเปล่าๆ

- Index ที่ไม่มี query ไหนใช้เลย → กิน storage + ทำให้ write ช้า แต่ไม่ได้อะไรกลับมา
- ต้อง monitor (เช่น `pg_stat_user_indexes` ใน PostgreSQL) แล้ว drop ทิ้ง

#### 3.5 Composite Index มีกฎ "Leftmost Prefix"

Index แบบ `(a, b, c)` ใช้ได้กับ query ที่ filter ตามลำดับ:
- ✅ `WHERE a = ?`
- ✅ `WHERE a = ? AND b = ?`
- ✅ `WHERE a = ? AND b = ? AND c = ?`
- ❌ `WHERE b = ?` — ใช้ index ไม่ได้ (ไม่มี `a` มาก่อน)
- ❌ `WHERE c = ?`

ลำดับ column ใน composite index จึงสำคัญมาก ออกแบบผิด = ใช้ไม่ได้

#### 3.6 Index ใช้ไม่ได้ใน Query บางรูปแบบ

DB หลายตัวจะ "ไม่ใช้ index" ถ้า query เขียนแบบนี้:

```sql
-- ❌ ใช้ฟังก์ชันครอบ column → index ใช้ไม่ได้
WHERE LOWER(email) = 'pobruk@example.com'
WHERE YEAR(created_at) = 2025

-- ✅ ต้องสร้าง functional index หรือเขียน query ใหม่
CREATE INDEX ix_users_email_lower ON users (LOWER(email));
-- หรือ
WHERE created_at >= '2025-01-01' AND created_at < '2026-01-01'

-- ❌ Type mismatch — column เป็น int แต่เทียบกับ string
WHERE user_id = '100'   -- บาง DB ทำ implicit cast แล้วเลิกใช้ index

-- ❌ LIKE ที่ขึ้นต้นด้วย wildcard
WHERE name LIKE '%john%'   -- ใช้ index ไม่ได้
WHERE name LIKE 'john%'    -- ใช้ index ได้
```

#### 3.7 Selectivity ต่ำ — Index อาจไม่คุ้ม

ถ้า column มี **cardinality ต่ำ** (ค่าซ้ำเยอะ) — เช่น `gender`, `is_active`, `status` ที่มี 3-4 ค่า — index แบบ B-tree อาจไม่ช่วย เพราะ query ยังต้องอ่าน row จำนวนมากอยู่ดี

Query planner อาจเลือก **full table scan** เพราะเร็วกว่า (sequential I/O เร็วกว่า random I/O)

ทางออก: ใช้ **partial index** เฉพาะค่าที่ rare:
```sql
-- แทนที่จะ index column status ทั้งหมด, index เฉพาะ rows ที่ค้นบ่อย
CREATE INDEX ix_orders_pending ON orders (created_at) WHERE status = 'pending';
```

#### 3.8 CREATE INDEX อาจ Lock Table

- PostgreSQL: `CREATE INDEX` แบบปกติ lock ตาราง (block write); ต้องใช้ `CREATE INDEX CONCURRENTLY` บน production
- MySQL: online DDL ดีขึ้นเรื่อยๆ แต่บางการเปลี่ยนแปลงยังต้อง downtime
- บน table ใหญ่ (>10M rows) — สร้าง index อาจกินเวลาเป็นชั่วโมง

#### 3.9 Query Planner เลือกผิดได้

บางครั้ง planner ตัดสินใจไม่ใช้ index ที่เราคิดว่ามันควรใช้ สาเหตุ:
- Statistics เก่า (ต้อง `ANALYZE`)
- Cardinality estimation ผิด
- Cost model ตัดสินใจว่า full scan ถูกกว่า

แก้: รัน `EXPLAIN ANALYZE` ดูจริงๆ, update statistics, hint planner (ถ้า DB รองรับ)

---

### 4. ประเภทของ Index ที่ควรรู้

| ประเภท | เหมาะกับ | DB ที่รองรับ |
|---------|---------|--------------|
| **B-tree** | equality, range, sort (default) | ทุกตัว |
| **Hash** | equality เท่านั้น (เร็วกว่า B-tree เล็กน้อย) | PostgreSQL, MySQL Memory engine |
| **GIN** | array, jsonb, full-text search | PostgreSQL |
| **GiST** | geometric, range types, full-text | PostgreSQL |
| **BRIN** | table ใหญ่มากที่ข้อมูล physical-ordered (time-series, log) | PostgreSQL |
| **Full-text** | text search | MySQL, PostgreSQL, SQL Server |
| **Spatial / R-tree** | geo data (lat/lng, polygon) | PostGIS, MySQL spatial |
| **Partial index** | filter เฉพาะ subset ของ rows | PostgreSQL, SQLite |
| **Functional / Expression** | index บน expression (`LOWER(email)`) | PostgreSQL, MySQL 8+ |
| **Covering (INCLUDE)** | include column ที่ไม่ใช่ key เพื่อ index-only scan | PostgreSQL 11+, SQL Server |

---

### 5. แนวทางตัดสินใจ — เมื่อไหร่ควรทำ Index

**ควรสร้าง index เมื่อ:**
- Column ปรากฏใน `WHERE`, `JOIN`, `ORDER BY` ของ query ที่รันบ่อย
- Cardinality สูง (ค่าหลากหลาย เช่น `email`, `phone`, `user_id`)
- Table มีขนาดใหญ่พอที่ scan ทั้งหมดจะช้า (เกิน ~10,000 rows)
- Workload เป็น read-heavy หรือ read:write ratio สูง
- เป็น Foreign Key (ส่วนใหญ่ควรมีเสมอใน PostgreSQL)
- ต้องการบังคับ uniqueness → `UNIQUE INDEX`

**ไม่ควรสร้าง index เมื่อ:**
- Table เล็กมาก (planner จะเลือก seq scan อยู่ดี)
- Column มี cardinality ต่ำ (boolean, enum 2-3 ค่า) — ใช้ partial index แทน
- Workload เป็น write-heavy เกือบล้วน, อ่านน้อย
- Column ถูกอัปเดตบ่อยมาก (cost ตอน update สูง)
- Query ดึงข้อมูล >20-30% ของ table อยู่แล้ว (full scan เร็วกว่า)
- Index ใกล้เคียงกันมีอยู่แล้ว (เช่น มี index `(a, b)` แล้ว ไม่ต้องเพิ่ม `(a)`)

**แนวทางการออกแบบ Composite Index:**
1. Equality columns ก่อน (`=`) → range columns ทีหลัง (`<`, `>`, `BETWEEN`)
2. Column ที่ filter ออก row ได้เยอะที่สุด (high selectivity) ก่อน
3. Column ที่ใช้ใน `ORDER BY` ใส่ตอนท้ายในลำดับเดียวกับ ORDER BY

---

### 6. ตัวอย่างเชิงปฏิบัติ

#### 6.1 สร้าง Index แบบต่างๆ

```sql
-- พื้นฐาน
CREATE INDEX ix_users_email ON users (email);

-- Unique
CREATE UNIQUE INDEX uq_users_email ON users (email);

-- Composite (equality มาก่อน range)
CREATE INDEX ix_orders_user_created ON orders (user_id, created_at DESC);

-- Partial — index เฉพาะ rows ที่ค้นบ่อย
CREATE INDEX ix_orders_pending
ON orders (created_at)
WHERE status = 'pending';

-- Functional — index บน expression
CREATE INDEX ix_users_email_lower ON users (LOWER(email));

-- Covering (PostgreSQL 11+)
CREATE INDEX ix_orders_user_covering
ON orders (user_id)
INCLUDE (status, total_amount);

-- สร้างแบบไม่ lock table (PostgreSQL)
CREATE INDEX CONCURRENTLY ix_orders_user_id ON orders (user_id);
```

#### 6.2 ตรวจสอบว่า index ถูกใช้จริงไหม

```sql
-- PostgreSQL
EXPLAIN ANALYZE
SELECT * FROM orders WHERE user_id = 12345 AND status = 'paid';

-- ผลที่ดี:
--   Index Scan using ix_orders_user_status on orders
--     (cost=0.43..8.45 rows=1 width=...) (actual time=0.05..0.07 ...)
--   Index Cond: (user_id = 12345)
--   Filter: (status = 'paid')
--
-- ผลที่ไม่ดี (ไม่ใช้ index):
--   Seq Scan on orders (cost=0.00..15234.00 ...)
--   Filter: (user_id = 12345 AND status = 'paid')
```

#### 6.3 หา Index ที่ไม่มีใครใช้ (PostgreSQL)

```sql
SELECT schemaname, relname AS table_name, indexrelname AS index_name,
       idx_scan, pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes
WHERE idx_scan = 0          -- ไม่เคยถูกใช้
  AND indexrelname NOT LIKE '%_pkey'   -- ไม่นับ primary key
ORDER BY pg_relation_size(indexrelid) DESC;
```

#### 6.4 ตัวอย่าง Trade-off ที่เห็นชัด

```sql
-- Table: 1 ล้าน rows
-- ไม่มี index บน email
SELECT * FROM users WHERE email = 'pobruk@example.com';
-- → Seq Scan: ~500ms

CREATE INDEX ix_users_email ON users (email);
SELECT * FROM users WHERE email = 'pobruk@example.com';
-- → Index Scan: ~0.5ms (เร็วขึ้น ~1000 เท่า)

-- แต่ INSERT
INSERT INTO users (email, ...) VALUES (...);
-- ก่อนมี index: ~0.3ms
-- หลังมี index: ~0.4ms (ช้าขึ้น ~30%)

-- ถ้า write-heavy → ต้องคำนวณดี ๆ ว่าคุ้มไหม
```

---

### 7. สรุป

| ด้าน | บวก | ลบ |
|------|-----|-----|
| Read performance | ✅ เร่ง query ได้หลายร้อย-หลายพันเท่า | — |
| Write performance | — | ❌ INSERT/UPDATE/DELETE ช้าลงตามจำนวน index |
| Storage | — | ❌ กิน disk เพิ่ม 10-30%+ ต่อ index |
| Memory | — | ❌ index ที่ใช้บ่อยควรอยู่ใน RAM → กิน buffer pool |
| Constraint | ✅ unique, FK lookup เร็ว | — |
| Maintenance | — | ❌ ต้อง VACUUM/REINDEX, monitor unused |
| Complexity | — | ❌ ต้องเข้าใจ leftmost prefix, selectivity, planner |

**หลักการสำคัญที่สุด:**
> **Index ที่ดีที่สุดคือ index ที่ "ตรงกับ query pattern จริงของระบบ" — ไม่ใช่ index ที่เยอะที่สุด**

ก่อนสร้าง index เพิ่มทุกครั้ง ถามตัวเองว่า:
1. มี query ไหนใช้ index นี้?
2. Query นั้นรันบ่อยแค่ไหน, สำคัญแค่ไหน?
3. Write penalty คุ้มกับ read benefit ไหม?
4. มี index อื่นที่ทำงานนี้ได้อยู่แล้วหรือไม่?

ใช้ `EXPLAIN ANALYZE` เป็นเครื่องมือหลักในการตัดสินใจเสมอ — ไม่ใช่เดา
