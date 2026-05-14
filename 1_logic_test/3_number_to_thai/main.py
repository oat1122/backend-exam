"""
เขียนโปรแกรมแปลงตัวเลขเป็นคำอ่านภาษาไทย

[Input]
number: positive number range from 0 to 10_000_000

[Output]
num_text: string of thai number call

[Example 1]
input = 101
output = หนึ่งร้อยเอ็ด

[Example 2]
input = -1
output = number can not less than 0
"""

from functools import lru_cache


# ============================================================
# Solution (ท่าหลัก): แตก digits ออกเป็น array แล้วไล่อ่านทีละหลัก
# ------------------------------------------------------------
# อ่านง่ายสุด เห็น logic ของกฎพิเศษ (เอ็ด/ยี่/สิบ) ชัดเจน
# Time: O(d) เมื่อ d = จำนวนหลัก   Space: O(d) จาก digits array
# ============================================================
class Solution:

    _DIGITS = ("", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า")
    _PLACES = ("", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน")

    def number_to_thai(self, number: int) -> str:
        if number < 0:
            return "number can not less than 0"
        if number == 0:
            return "ศูนย์"
        return self._build(number, is_continuation=False)

    def _build(self, n: int, is_continuation: bool) -> str:
        if n >= 1_000_000:
            upper, lower = divmod(n, 1_000_000)
            text = self._build(upper, is_continuation) + "ล้าน"
            if lower > 0:
                text += self._build(lower, is_continuation=True)
            return text
        return self._read_below_million(n, is_continuation)

    def _read_below_million(self, n: int, is_continuation: bool) -> str:
        digits = []
        temp = n
        for _ in range(6):
            digits.append(temp % 10)
            temp //= 10

        has_higher_digit = any(d != 0 for d in digits[1:])

        parts = []
        for p in range(5, -1, -1):
            d = digits[p]
            if d == 0:
                continue
            if p == 1:
                if d == 1:
                    parts.append("สิบ")
                elif d == 2:
                    parts.append("ยี่สิบ")
                else:
                    parts.append(self._DIGITS[d] + "สิบ")
            elif p == 0:
                if d == 1 and (has_higher_digit or is_continuation):
                    parts.append("เอ็ด")
                else:
                    parts.append(self._DIGITS[d])
            else:
                parts.append(self._DIGITS[d] + self._PLACES[p])
        return "".join(parts)


# ============================================================
# SolutionV2: Place-value ตรงๆ ไม่สร้าง digit array
# ------------------------------------------------------------
# ใช้ divmod ทีเดียวได้ทั้งผลหารและเศษ (เร็วกว่า // แล้ว % แยก)
# ไม่ alloc list ของ digits → memory น้อยกว่า
# Time: O(1)  Space: O(1)  (จำนวนหลักคงที่)
# ============================================================
class SolutionV2:

    _DIGITS = ("", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า")

    def number_to_thai(self, number: int) -> str:
        if number < 0:
            return "number can not less than 0"
        if number == 0:
            return "ศูนย์"

        if number >= 1_000_000:
            upper, lower = divmod(number, 1_000_000)
            result = self._below_million(upper, is_cont=False) + "ล้าน"
            if lower:
                result += self._below_million(lower, is_cont=True)
            return result
        return self._below_million(number, is_cont=False)

    def _below_million(self, n: int, is_cont: bool) -> str:
        parts = []
        D = self._DIGITS  # local var → lookup เร็วกว่าใน loop

        # แสน หมื่น พัน ร้อย — pattern เดียวกัน
        for place_val, place_word in (
            (100_000, "แสน"),
            (10_000, "หมื่น"),
            (1_000, "พัน"),
            (100, "ร้อย"),
        ):
            d, n = divmod(n, place_val)
            if d:
                parts.append(D[d] + place_word)

        # หลักสิบ: กฎพิเศษ "สิบ" และ "ยี่สิบ"
        d, n = divmod(n, 10)
        if d == 1:
            parts.append("สิบ")
        elif d == 2:
            parts.append("ยี่สิบ")
        elif d:
            parts.append(D[d] + "สิบ")

        # หลักหน่วย: ตัดสินด้วย parts (ถ้ามีของแล้วแปลว่ามีหลักนำหน้า)
        if n == 1 and (parts or is_cont):
            parts.append("เอ็ด")
        elif n:
            parts.append(D[n])

        return "".join(parts)


# ============================================================
# SolutionV3: Precomputed lookup table (เน้น speed)
# ------------------------------------------------------------
# คำนวณคำอ่าน 00-99 ไว้ล่วงหน้าใน __init__ แล้ว runtime แค่ lookup
# มี 2 ตาราง: เวอร์ชัน "เอ็ด" (มีคำนำหน้า) และ "หนึ่ง" (ยืนเดี่ยว)
# ต้นทุน: เพิ่ม memory ~200 string ต่อ instance (จ่ายครั้งเดียว)
# ============================================================
class SolutionV3:

    _DIGITS = ("", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า")

    def __init__(self):
        self._tens_et = self._build_00_99(use_et=True)
        self._tens_nung = self._build_00_99(use_et=False)

    def _build_00_99(self, use_et: bool) -> tuple:
        table = [""] * 100
        for n in range(100):
            tens, ones = divmod(n, 10)
            s = ""
            if tens == 1:
                s = "สิบ"
            elif tens == 2:
                s = "ยี่สิบ"
            elif tens:
                s = self._DIGITS[tens] + "สิบ"

            if ones == 1 and (tens or use_et):
                s += "เอ็ด"
            elif ones:
                s += self._DIGITS[ones]
            table[n] = s
        return tuple(table)

    def number_to_thai(self, number: int) -> str:
        if number < 0:
            return "number can not less than 0"
        if number == 0:
            return "ศูนย์"
        if number >= 1_000_000:
            upper, lower = divmod(number, 1_000_000)
            r = self._below_million(upper, is_cont=False) + "ล้าน"
            return r + self._below_million(lower, is_cont=True) if lower else r
        return self._below_million(number, is_cont=False)

    def _below_million(self, n: int, is_cont: bool) -> str:
        parts = []
        D = self._DIGITS

        d, n = divmod(n, 100_000)
        if d:
            parts.append(D[d] + "แสน")
        d, n = divmod(n, 10_000)
        if d:
            parts.append(D[d] + "หมื่น")
        d, n = divmod(n, 1_000)
        if d:
            parts.append(D[d] + "พัน")
        d, n = divmod(n, 100)
        if d:
            parts.append(D[d] + "ร้อย")

        # n ตอนนี้คือ 00-99 → lookup ทีเดียว
        if n:
            table = self._tens_et if (parts or is_cont) else self._tens_nung
            parts.append(table[n])

        return "".join(parts)


# ============================================================
# SolutionV4: lru_cache ครอบ V3 (เหมาะกับ input ซ้ำเยอะ)
# ------------------------------------------------------------
# เรียกเลขเดิมซ้ำ = O(1) lookup ทันที
# ใช้ closure ของ lru_cache รอบ method ของ V3 — ไม่ต้องใส่
# self ใน cache key (หลีกเลี่ยง memory leak)
# ============================================================
class SolutionV4(SolutionV3):

    def __init__(self, cache_size: int = 4096):
        super().__init__()
        # ครอบ method ที่ self bind ไว้แล้ว — cache key เป็น (number,) เท่านั้น
        self.number_to_thai = lru_cache(maxsize=cache_size)(super().number_to_thai)


# ============================================================
# Tests + Benchmark
# ============================================================
if __name__ == "__main__":
    import timeit

    test_cases = [
        # โจทย์ตัวอย่าง
        (101,        "หนึ่งร้อยเอ็ด"),
        (-1,         "number can not less than 0"),

        # edge cases
        (0,          "ศูนย์"),
        (1,          "หนึ่ง"),
        (10,         "สิบ"),
        (11,         "สิบเอ็ด"),
        (20,         "ยี่สิบ"),
        (21,         "ยี่สิบเอ็ด"),
        (25,         "ยี่สิบห้า"),
        (100,        "หนึ่งร้อย"),
        (105,        "หนึ่งร้อยห้า"),
        (999,        "เก้าร้อยเก้าสิบเก้า"),
        (1_000,      "หนึ่งพัน"),
        (1_001,      "หนึ่งพันเอ็ด"),
        (10_000,     "หนึ่งหมื่น"),
        (100_000,    "หนึ่งแสน"),
        (123_456,    "หนึ่งแสนสองหมื่นสามพันสี่ร้อยห้าสิบหก"),

        # หลักล้าน
        (1_000_000,  "หนึ่งล้าน"),
        (1_000_001,  "หนึ่งล้านเอ็ด"),
        (2_000_021,  "สองล้านยี่สิบเอ็ด"),
        (10_000_000, "สิบล้าน"),
    ]

    solutions = [
        ("Solution    (digit array)",   Solution()),
        ("SolutionV2  (place-value)",   SolutionV2()),
        ("SolutionV3  (precomputed)",   SolutionV3()),
        ("SolutionV4  (lru_cache)  ",   SolutionV4()),
    ]

    # ---------- Correctness ----------
    for name, sol in solutions:
        passed = 0
        fail_lines = []
        for n, expected in test_cases:
            got = sol.number_to_thai(n)
            if got == expected:
                passed += 1
            else:
                fail_lines.append(f"    FAIL {n} -> {got} (expected {expected})")
        status = "OK" if passed == len(test_cases) else "FAIL"
        print(f"[{status}] {name}  {passed}/{len(test_cases)} passed")
        for line in fail_lines:
            print(line)

    # ---------- Speed (timeit) ----------
    print("\n--- Benchmark (1000 calls per input, sum across all test cases) ---")
    # ใช้เฉพาะเลขที่เป็นบวก (รวม 0) เพื่อเทียบ logic จริง
    numbers = [n for n, _ in test_cases if n >= 0]
    for name, sol in solutions:
        fn = sol.number_to_thai
        elapsed = timeit.timeit(
            lambda: [fn(n) for n in numbers],
            number=1000,
        )
        print(f"  {name}: {elapsed*1000:7.2f} ms")
