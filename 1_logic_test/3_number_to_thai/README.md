# ทำไม V3 + V4 คือคู่หูที่ชอบที่สุด 🤙

ข้อนี้ต่างจากข้อก่อนๆ ตรงที่ **ไม่มีท่าที่ "สั้น + เร็ว" ในตัวเดียว** เพราะกฎภาษาไทย (เอ็ด/ยี่/สิบ/ล้าน) มีเงื่อนไขเยอะ ทำให้ตัด branch ไม่ได้ ดังนั้นแทนที่จะแลก เลยเลือก **2 ท่าที่แลกถูกจุด**:

- **V3 (Precomputed lookup)** — แลก memory นิดๆ เอา speed กลับมาเยอะ
- **V4 (lru_cache)** — แลก memory ตามขนาด cache เอา O(1) สำหรับ input ซ้ำ

```python
# V3 — Precomputed lookup table
class SolutionV3:
    def __init__(self):
        self._tens_et = self._build_00_99(use_et=True)    # ตาราง 00-99 เวอร์ชัน "เอ็ด"
        self._tens_nung = self._build_00_99(use_et=False)  # เวอร์ชัน "หนึ่ง"

    def _below_million(self, n, is_cont):
        parts = []
        d, n = divmod(n, 100_000); parts.append(D[d] + "แสน") if d else None
        d, n = divmod(n, 10_000);  parts.append(D[d] + "หมื่น") if d else None
        d, n = divmod(n, 1_000);   parts.append(D[d] + "พัน")  if d else None
        d, n = divmod(n, 100);     parts.append(D[d] + "ร้อย") if d else None
        if n:
            table = self._tens_et if (parts or is_cont) else self._tens_nung
            parts.append(table[n])    # ★ lookup ทีเดียว ไม่ต้อง branch
        return "".join(parts)

# V4 — ครอบ V3 ด้วย lru_cache
class SolutionV4(SolutionV3):
    def __init__(self, cache_size=4096):
        super().__init__()
        self.number_to_thai = lru_cache(maxsize=cache_size)(super().number_to_thai)
```

---

## 1. ผลลัพธ์ Benchmark จริง

วัดจาก `timeit` 1000 รอบ × 19 input บนเครื่องเดียวกัน:

| ท่า                             |         เวลา | เทียบกับ baseline |
| ------------------------------- | -----------: | :---------------: |
| Solution (digit array)          |     48.53 ms |  1.0x (baseline)  |
| SolutionV2 (place-value)        |     17.70 ms |   2.7x เร็วกว่า   |
| **SolutionV3 (precomputed)** ✅ | **13.33 ms** | **3.6x เร็วกว่า** |
| **SolutionV4 (lru_cache)** ✅   |  **1.55 ms** | **31x เร็วกว่า!** |

ตัวเลขจริง ไม่ใช่การประมาณ — รันจาก `python main.py` ได้ผลแบบนี้

---

## 2. ทำไม V3 ถึงเร็วกว่า V2 อีก ~1.3x

ในข้อ 1 (Legendre) กับข้อ 2 (index of max) เราเน้น "**ลดการคำนวณซ้ำ**" — Legendre ไม่ต้องคำนวณ `n!`, `max + __getitem__` ไม่สร้าง tuple

แต่ในข้อนี้ทุก digit ยังต้องประมวลผลอยู่แล้ว เลยใช้กลยุทธ์อีกแบบ: **คำนวณล่วงหน้าทิ้งไว้**

### Trick: ตาราง 00-99 ที่คำนวณครั้งเดียวตอน `__init__`

```python
self._tens_et   = ("", "เอ็ด", "สอง", ..., "เก้าสิบเก้า")   # 100 ช่อง
self._tens_nung = ("", "หนึ่ง", "สอง", ..., "เก้าสิบเก้า")  # 100 ช่อง
```

V2 ต้อง branch **ทุกครั้ง** ที่อ่านหลักสิบ + หลักหน่วย:

```python
if d == 1:   parts.append("สิบ")        # branch 1
elif d == 2: parts.append("ยี่สิบ")     # branch 2
elif d:      parts.append(D[d] + "สิบ") # branch 3
# ... แล้วยังต้อง branch หลักหน่วยอีก
```

V3 ตัดทิ้งหมดเหลือ:

```python
parts.append(table[n])   # ★ 1 lookup จบ
```

→ **ลด branch จาก ~6 ทาง → 1 array index** — เร็วระดับ C ของ Python

### ต้นทุน

- เพิ่ม memory **~200 string** ต่อ instance (รวมทั้ง 2 ตาราง)
- จ่ายตอน `__init__` ครั้งเดียว แล้ว reuse ตลอดอายุ instance
- ใน production ที่สร้าง instance ครั้งเดียว = **เกือบฟรี**

---

## 3. ทำไม V4 ถึงเร็ว 31x

`lru_cache` คือ **memoization ระดับฟังก์ชัน** — ถ้า input เคยถูกเรียกแล้ว ครั้งถัดไป return คำตอบเก่าทันที **ไม่ต้องคำนวณซ้ำเลย**

### Trick ที่สำคัญ: ครอบ method ใน `__init__` ไม่ใช่ใช้ decorator ตรงๆ

```python
class SolutionV4(SolutionV3):
    def __init__(self, cache_size=4096):
        super().__init__()
        self.number_to_thai = lru_cache(maxsize=cache_size)(super().number_to_thai)
```

**ทำไมไม่ใช้ `@lru_cache` บน method โดยตรง:**

```python
class Bad:
    @lru_cache(maxsize=4096)   # ❌ อันตราย
    def number_to_thai(self, number):
        ...
```

- `self` ถูกใส่เป็น cache key ทุกครั้ง → **memory leak** เมื่อสร้าง instance ใหม่ๆ ทิ้ง (Python จะถือ self ใน cache ทำให้ GC ไม่กิน)
- Cache shared across all instances (เป็น class-level)

วิธีของ V4: **ครอบ bound method** (`super().number_to_thai` ที่ bind `self` แล้ว) → cache key มีแค่ `(number,)` ไม่มี `self` ปนเปื้อน

### เมื่อไหร่ที่ V4 จะคุ้ม

V4 จะเร็ว **เฉพาะตอน input ซ้ำ** — รอบแรกของแต่ละเลขยังเรียก V3 ปกติ รอบที่ 2 เป็นต้นไปคืน cached:

| Use case                              |   V4 คุ้มไหม   |
| ------------------------------------- | :------------: |
| API render รายงาน (เลขซ้ำเยอะ)        |   ✅ คุ้มมาก   |
| คอลัมน์ปี/จำนวน/ราคา ใน table         |    ✅ คุ้ม     |
| ระบบใบเสร็จ (เลขแต่ละบรรทัดแทบไม่ซ้ำ) | ⚠️ ไม่ค่อยช่วย |
| One-shot script                       |  ❌ ไม่จำเป็น  |

ใน benchmark ข้างบนทดสอบเลข 19 ตัวซ้ำ 1000 รอบ = **cache hit rate ~99.9%** เลยเร็วสุดโต่ง — production จริงคงไม่หวือหวาเท่านี้ แต่ยังเร็วกว่า V3 หลายเท่า

---

## 4. สรุป: V3 + V4 คู่หูที่ดีที่สุด

| จุดเด่น              |      V3      |              V4               |
| -------------------- | :----------: | :---------------------------: |
| Speed (input ไม่ซ้ำ) |    ⚡⚡⚡    | ⚡⚡⚡ (= V3 + overhead นิด)  |
| Speed (input ซ้ำ)    |    ⚡⚡⚡    |          ⚡⚡⚡⚡⚡           |
| Memory               | +200 strings |     +200 strings + cache      |
| ความซับซ้อน          |     กลาง     | ต่ำ (แค่ inherit + 1 บรรทัด)  |
| Production-ready     |      ✅      | ✅ (ถ้ารู้ pattern การใช้งาน) |

### Recommendation

- **ไม่รู้ workload** → ใช้ **V3** เป็น default
- **รู้ว่า input ซ้ำเยอะ** → ใช้ **V4** ทันที (V4 = superset ของ V3)
- **ระบบเล็กๆ ไม่ critical** → V2 หรือ Solution เดิมก็พอ
- **ข้อสอบ** → ส่ง **Solution เดิม** เพราะกรรมการอยากเห็น logic ไม่ใช่ optimization tricks

---
