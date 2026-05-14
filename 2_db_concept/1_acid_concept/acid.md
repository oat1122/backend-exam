# ACID ในการพัฒนาระบบหลังบ้าน

## Response Section

### 1. ความหมายของตัวอักษร A, C, I, D

**ACID** คือคุณสมบัติ 4 ประการที่ database ทรานแซคชั่น (transaction) ที่ดีต้องรับประกันได้ Jim Gray เป็นคนเสนอแนวคิดนี้ในยุค 70-80 และกลายเป็นมาตรฐานของ relational database ทุกตัวจนถึงปัจจุบัน

---

#### A - Atomicity (ความเป็นปรมาณู)

ทรานแซคชั่นเป็นหน่วยเดียวที่ "แยกไม่ได้" — operation ทั้งหมดข้างในต้อง **สำเร็จทั้งหมด หรือ ล้มเหลวทั้งหมด** ห้ามทำครึ่งๆ กลางๆ

ตัวอย่าง: โอนเงิน 1,000 บาท จาก A ไป B ประกอบด้วย 2 step
1. หักเงินจากบัญชี A
2. เพิ่มเงินให้บัญชี B

ถ้า step 1 สำเร็จแต่ step 2 ล้มเหลว (เช่น server ดับ) → ระบบต้อง **rollback step 1** ให้กลับเหมือนเดิม ห้ามมีเคสที่เงินหายไป 1,000 บาทโดยไม่ถึงปลายทาง

#### C - Consistency (ความสอดคล้อง)

ทรานแซคชั่นต้องพา database จาก "valid state" หนึ่ง ไปสู่ "valid state" ใหม่ — กฎเกณฑ์ที่กำหนดไว้ (constraints, foreign keys, business rules) ต้องไม่ถูกละเมิดหลัง commit

ตัวอย่างกฎที่ database ต้องคงไว้:
- `balance >= 0` (ยอดเงินติดลบไม่ได้)
- foreign key — `order.user_id` ต้องมี user ที่มีอยู่จริง
- unique — email ห้ามซ้ำ
- business rule — ยอดรวมของ order = sum ของ line items

ถ้าทรานแซคชั่นจะทำให้ state ไม่ valid → ต้อง abort

> **หมายเหตุสำคัญ:** "C" ใน ACID เป็นตัวอักษรที่ "คลุมเครือ" ที่สุด เพราะเป็นการรวมความรับผิดชอบระหว่าง database กับ application — รายละเอียดในหัวข้อ 2

#### I - Isolation (ความเป็นอิสระ)

ทรานแซคชั่นที่รันพร้อมกันต้องให้ผลลัพธ์ "เสมือนว่ารันทีละตัว" (serializable) — ห้าม transaction หนึ่งเห็น state ที่ยังไม่ commit ของอีก transaction (ในเชิงอุดมคติ)

ปัญหา concurrency ที่ isolation ต้องป้องกัน:
- **Dirty read** — อ่านข้อมูลที่อีก transaction ยังไม่ commit (อาจ rollback)
- **Non-repeatable read** — อ่าน row เดียวกัน 2 ครั้งใน transaction เดียว ได้ค่าต่างกัน
- **Phantom read** — query ด้วยเงื่อนไขเดียวกัน 2 ครั้ง ได้จำนวน row ต่างกัน
- **Lost update** — 2 transaction อ่าน-แก้-เขียน พร้อมกัน → update ของอันแรกหายไป

ใน practice มี **isolation level** 4 ระดับให้เลือก (SQL standard):

| Level            | Dirty read | Non-repeat | Phantom | ความเร็ว |
|------------------|------------|------------|---------|---------|
| Read Uncommitted | ❌ เกิดได้ | ❌ เกิดได้ | ❌ เกิดได้ | เร็วสุด |
| Read Committed   | ✅ ป้องกัน | ❌ เกิดได้ | ❌ เกิดได้ | (default ของ PostgreSQL, Oracle) |
| Repeatable Read  | ✅         | ✅         | ❌ เกิดได้ | (default ของ MySQL InnoDB) |
| Serializable     | ✅         | ✅         | ✅         | ช้าสุด, ปลอดภัยสุด |

ยิ่ง isolation สูง → ปลอดภัยขึ้น แต่ throughput ต่ำลง (lock มากขึ้น, retry บ่อยขึ้น)

#### D - Durability (ความคงทน)

เมื่อ database ตอบกลับว่า "commit สำเร็จ" แล้ว → ข้อมูลต้องไม่หาย **แม้** เครื่อง crash, power outage, OS kernel panic ทันทีหลังจากนั้น

วิธีที่ database ใช้:
- **Write-Ahead Log (WAL)** — เขียน log ลง disk **ก่อน** จะแก้ข้อมูลจริง ถ้า crash ก็ replay log ตอนเปิดเครื่องใหม่
- **fsync()** — บังคับให้ OS เขียนลง disk จริงๆ ไม่ใช่ค้างใน OS page cache
- **Replication** — copy ข้อมูลไป replica อย่างน้อยอีก 1 เครื่อง (synchronous commit)

---

### 2. ใครรับผิดชอบอะไร — Database vs Application

ความเข้าใจผิดที่พบบ่อย: "ใช้ database ที่ ACID-compliant แล้วก็ปลอดภัย" — ผิด

ACID **บอกแค่ว่า database ทำอะไรให้ได้** แต่ application ก็มีส่วนรับผิดชอบเช่นกัน โดยเฉพาะข้อ C (Consistency) และเรื่องการ "ใช้ feature ของ database อย่างถูกต้อง"

#### ตารางสรุปความรับผิดชอบ

| ACID | Database รับผิดชอบ | Application ต้องรับผิดชอบ |
|------|---------------------|--------------------------|
| **A** Atomicity | จัดเตรียม mechanism `BEGIN` / `COMMIT` / `ROLLBACK`, WAL, undo log | **ห่อ operation ใน transaction**, catch exception แล้วสั่ง rollback, กำหนด transaction boundary ให้ถูก (ไม่กว้างเกิน/แคบเกิน) |
| **C** Consistency | บังคับใช้ schema constraints: `NOT NULL`, `UNIQUE`, `FOREIGN KEY`, `CHECK`, triggers | **เกือบทั้งหมดของ business rules** — กฎที่ schema express ไม่ได้ ต้อง validate ในโค้ด (เช่น "ยอดสะสมต้องเกิน 1,000 ถึงใช้คูปองได้") |
| **I** Isolation | implement isolation levels (locking, MVCC), detect deadlock | **เลือก isolation level** ที่เหมาะกับงาน, handle serialization failure แล้ว retry, ใช้ `SELECT ... FOR UPDATE` / optimistic locking ตอนจำเป็น |
| **D** Durability | fsync, WAL, replication mechanism | **config ระดับ durability** ที่ต้องการ (synchronous vs async replication), backup/PITR strategy, ห้ามปิด fsync เพื่อ "เอาเร็ว" บน production data สำคัญ |

#### ขอบเขตที่ database **ไม่ได้** ดูแลให้

1. **Business rules ที่ซับซ้อน** — เช่น "ลูกค้า tier silver ห้ามใช้คูปอง gold", "promotion ใช้ร่วมกันไม่ได้" → ต้อง validate ในโค้ด
2. **Transaction boundary** — ถ้าโค้ดเขียน 2 query นอก transaction → ไม่มี atomicity ให้ DB ก็ช่วยไม่ได้
3. **Race condition ที่อยู่นอก SQL** — เช่น "อ่านยอด → คำนวณใน application → เขียนกลับ" โดยไม่ lock → 2 user ทำพร้อมกัน → lost update
4. **Idempotency** — DB ไม่รู้ว่า request 2 อันที่ POST มาคือ retry หรือ 2 transaction ใหม่ ต้อง app จัดการ (ดูที่ idempotency-key pattern)
5. **Distributed transaction** — ถ้ามีหลาย microservice / หลาย DB → ACID ของแต่ละตัวไม่ครอบคลุม cross-service ต้องใช้ Saga / 2PC / outbox pattern
6. **Validation ก่อน insert** — DB จะ reject ตอน insert ถ้าผิด constraint แต่ user-friendly error message, retry logic, partial failure handling ต้อง app ทำเอง

---

### 3. ตัวอย่างชัดเจน: ระบบโอนเงิน

#### Database ทำหน้าที่ของตัวเอง

```sql
CREATE TABLE accounts (
    id          BIGSERIAL PRIMARY KEY,
    owner_id    BIGINT NOT NULL REFERENCES users(id),
    balance     NUMERIC(18, 2) NOT NULL,
    version     INT NOT NULL DEFAULT 0,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Consistency ฝั่ง DB: ห้ามยอดติดลบ
    CONSTRAINT balance_non_negative CHECK (balance >= 0)
);

CREATE TABLE transfers (
    id          BIGSERIAL PRIMARY KEY,
    from_id     BIGINT NOT NULL REFERENCES accounts(id),
    to_id       BIGINT NOT NULL REFERENCES accounts(id),
    amount      NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Consistency: โอนให้ตัวเองไม่ได้
    CONSTRAINT no_self_transfer CHECK (from_id <> to_id)
);
```

สิ่งที่ DB รับประกันให้:
- `balance >= 0` — ต่อให้ app ลืม check, DB จะ reject
- `from_id <> to_id` — โอนให้ตัวเอง insert ไม่ผ่าน
- FK บังคับ `owner_id`, `from_id`, `to_id` ต้องมีจริง
- `BEGIN`/`COMMIT` → ทั้ง 3 operations (หัก, เพิ่ม, log) เป็น atomic

#### Application รับผิดชอบส่วนของตัวเอง

```python
from decimal import Decimal
from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, OperationalError
import time


class InsufficientFunds(Exception):
    pass


def transfer(session: Session, from_id: int, to_id: int, amount: Decimal,
             max_retries: int = 3):
    # ----- Consistency: business rules ที่ DB ไม่รู้ -----
    if amount <= 0:
        raise ValueError("จำนวนเงินต้องมากกว่า 0")
    if amount > Decimal("1000000"):
        raise ValueError("เกินวงเงินสูงสุดต่อรายการ")
    if from_id == to_id:
        raise ValueError("โอนเข้าบัญชีตัวเองไม่ได้")
    # (กฎอื่นๆ: KYC tier, ช่วงเวลา, blocked account ...)

    # ----- Isolation: retry loop สำหรับ serialization conflict -----
    for attempt in range(max_retries):
        try:
            # ----- Atomicity: ห่อใน transaction -----
            with session.begin():
                # ----- Isolation: lock 2 บัญชีตามลำดับ id เพื่อกัน deadlock -----
                ids_sorted = sorted([from_id, to_id])
                accounts = session.execute(
                    select(Account)
                    .where(Account.id.in_(ids_sorted))
                    .with_for_update()       # SELECT ... FOR UPDATE
                    .order_by(Account.id)
                ).scalars().all()

                accs = {a.id: a for a in accounts}
                from_acc, to_acc = accs[from_id], accs[to_id]

                # business rule check หลังได้ lock (เห็นยอดล่าสุด)
                if from_acc.balance < amount:
                    raise InsufficientFunds()

                from_acc.balance -= amount
                to_acc.balance += amount

                session.add(Transfer(
                    from_id=from_id, to_id=to_id, amount=amount
                ))
            # commit อัตโนมัติเมื่อออกจาก with block
            return

        except OperationalError as e:
            # deadlock / serialization failure → retry
            if attempt == max_retries - 1:
                raise
            time.sleep(0.05 * (2 ** attempt))  # exponential backoff

        except IntegrityError:
            # ถ้าหลุดมาถึงตรงนี้ = DB ปฏิเสธด้วย CHECK (balance >= 0)
            # = safety net ของ database ทำงาน ส่วนใหญ่จะไม่ถึงตรงนี้
            # เพราะ app เช็ค balance ก่อนแล้ว
            raise
```

จุดที่ application รับผิดชอบในโค้ดข้างบน:
- **กฎทางธุรกิจ** — วงเงิน, โอนหาตัวเอง, KYC tier (DB ไม่รู้)
- **Transaction boundary** — `with session.begin():` กำหนดขอบเขต atomicity
- **Locking strategy** — `with_for_update()` กัน race condition + sort by id กัน deadlock
- **Retry logic** — `OperationalError` คือ serialization conflict, ต้อง retry เอง
- **Error handling** — แปลง exception ของ DB เป็น domain error ที่ user เข้าใจ

---

### 4. สรุปแบบสั้น

| คำถาม | คำตอบ |
|-------|-------|
| ACID ย่อมาจากอะไร | Atomicity, Consistency, Isolation, Durability |
| DB รับผิดชอบหลัก | A (commit/rollback), I (locking/MVCC), D (WAL/fsync), C เฉพาะ schema-level |
| Application รับผิดชอบหลัก | C ในระดับ business rule, transaction boundary, isolation level เลือกใช้, retry, idempotency, distributed consistency |
| จุดที่ผิดบ่อย | คิดว่า "DB ACID แล้วโค้ดยังไงก็ปลอดภัย" → ผิด ถ้าโค้ดไม่ห่อ transaction, ไม่ lock, หรือไม่ validate business rule |

แนวคิดสำคัญ: **ACID เป็นเครื่องมือ ไม่ใช่ตัวรับประกันสำเร็จรูป** application ต้องรู้ว่ามีเครื่องมือนี้แล้วใช้ให้ถูก ไม่งั้นต่อให้ DB ดีแค่ไหน race condition กับ duplicate ก็ยังเกิดได้
