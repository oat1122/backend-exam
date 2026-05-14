"""
เขียบนโปรแกรมแปลงตัวเลยเป็นตัวเลข roman

[Input]
number: list of numbers

[Output]
roman_text: roman number

[Example 1]
input = 101
output = CI

[Example 2]
input = -1
output = number can not less than 0
"""


# ============================================================
# Solution (ท่าหลัก): Greedy + ตารางคู่ลดรูป
# ------------------------------------------------------------
# รวมคู่ลดรูป (4, 9, 40, 90, 400, 900) ไว้ในตารางเลย
# ทำให้ greedy ลบจากใหญ่ไปเล็กได้โดยไม่ต้องเขียน logic ลบแยก
# Time: O(13) ≈ O(1)   Space: O(1)
# ============================================================
class Solution:

    _ROMAN = (
        (1000, "M"),
        (900,  "CM"),
        (500,  "D"),
        (400,  "CD"),
        (100,  "C"),
        (90,   "XC"),
        (50,   "L"),
        (40,   "XL"),
        (10,   "X"),
        (9,    "IX"),
        (5,    "V"),
        (4,    "IV"),
        (1,    "I"),
    )

    def number_to_roman(self, number: int) -> str:
        if number < 0:
            return "number can not less than 0"
        if number == 0:
            return ""
        if number > 3999:
            return "number can not greater than 3999"

        parts = []
        for value, symbol in self._ROMAN:
            count, number = divmod(number, value)
            if count:
                parts.append(symbol * count)
            if number == 0:
                break
        return "".join(parts)


# ============================================================
# SolutionV1: Lookup table ตามหลัก — O(1) ไม่มี loop
# ------------------------------------------------------------
# precompute ตารางสำหรับเลข 0-9 ของแต่ละหลัก (พัน, ร้อย, สิบ, หน่วย)
# แล้ว runtime แค่ตัดเลขเป็น 4 หลัก + concat — เสร็จใน 4 lookup
# เร็วที่สุดในบรรดาท่าทั้งหมด (ไม่มี loop, ไม่มี branch ของ logic หลัก)
# ============================================================
class SolutionV1:

    _M = ("", "M", "MM", "MMM")
    _C = ("", "C", "CC", "CCC", "CD", "D", "DC", "DCC", "DCCC", "CM")
    _X = ("", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC")
    _I = ("", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX")

    def number_to_roman(self, n: int) -> str:
        if n < 0:
            return "number can not less than 0"
        if n == 0:
            return ""
        if n > 3999:
            return "number can not greater than 3999"

        # ตัดเลขเป็น 4 หลัก แล้ว lookup ตรง — concat 4 string จบ
        return (
            self._M[n // 1000]
            + self._C[n // 100 % 10]
            + self._X[n // 10 % 10]
            + self._I[n % 10]
        )


# ============================================================
# SolutionV2: Pattern-based — เข้าใจกฎ Roman ในตัว
# ------------------------------------------------------------
# ทุกหลักของ Roman มี pattern เดียวกัน:
#   1-3 -> ซ้ำสัญลักษณ์ "หนึ่ง"
#   4   -> "หนึ่ง" + "ห้า"   (ลดรูป)
#   5-8 -> "ห้า" + ซ้ำ "หนึ่ง"
#   9   -> "หนึ่ง" + "สิบ"  (ลดรูป)
# จึงเขียน rule เดียวที่ใช้ได้ทุกหลัก
# ============================================================
class SolutionV2:

    # (สัญลักษณ์ "หนึ่ง", "ห้า", "สิบ") ของแต่ละหลัก
    _LEVELS = (
        ("I", "V", "X"),   # หน่วย
        ("X", "L", "C"),   # สิบ
        ("C", "D", "M"),   # ร้อย
        ("M", "", ""),     # พัน (สูงสุด MMM ไม่มีลดรูป)
    )

    @staticmethod
    def _digit(d: int, one: str, five: str, ten: str) -> str:
        # กฎเดียวใช้ได้ทุกหลัก — นี่คือ "essence" ของระบบ Roman
        if d == 0:
            return ""
        if d <= 3:
            return one * d
        if d == 4:
            return one + five
        if d <= 8:
            return five + one * (d - 5)
        return one + ten  # d == 9

    def number_to_roman(self, n: int) -> str:
        if n < 0:
            return "number can not less than 0"
        if n == 0:
            return ""
        if n > 3999:
            return "number can not greater than 3999"

        parts = []
        # ไล่จากหลักพันลงมาหลักหน่วย (level 3 -> 0)
        for level in range(3, -1, -1):
            d = (n // (10 ** level)) % 10
            parts.append(self._digit(d, *self._LEVELS[level]))
        return "".join(parts)


# ============================================================
# SolutionV3: Unary + Replace — trick น่าสนใจ
# ------------------------------------------------------------
# แนวคิด: เขียนเลขเป็น "I" ตามจำนวน แล้ว replace ย่อทีละขั้น
# สวยเชิงแนวคิด สะท้อนวิวัฒนาการของ Roman (tally -> ย่อสัญลักษณ์)
# ข้อเสีย: ช้ามาก — n=3999 ต้องสร้าง string ยาว 3999 ก่อน
# ============================================================
class SolutionV3:

    # คู่ replace เรียงตามลำดับที่ต้องทำ (สำคัญ ห้ามสลับ)
    _RULES = (
        # หลักหน่วย / สิบ
        ("IIIIIIIIII", "X"),   # 10 I -> X
        ("VV",         "X"),   # 2 V -> X
        ("IIIII",      "V"),   # 5 I -> V
        ("IIII",       "IV"),  # ลดรูป
        ("VIV",        "IX"),  # 5+4 -> 9
        # หลักสิบ / ร้อย
        ("XXXXXXXXXX", "C"),
        ("LL",         "C"),
        ("XXXXX",      "L"),
        ("XXXX",       "XL"),
        ("LXL",        "XC"),
        # หลักร้อย / พัน
        ("CCCCCCCCCC", "M"),
        ("DD",         "M"),
        ("CCCCC",      "D"),
        ("CCCC",       "CD"),
        ("DCD",        "CM"),
    )

    def number_to_roman(self, n: int) -> str:
        if n < 0:
            return "number can not less than 0"
        if n == 0:
            return ""
        if n > 3999:
            return "number can not greater than 3999"

        s = "I" * n  # เริ่มจาก unary (tally marks)
        for old, new in self._RULES:
            s = s.replace(old, new)
        return s


# ============================================================
# Tests + Benchmark
# ============================================================
if __name__ == "__main__":
    import timeit

    test_cases = [
        (101,  "CI"),
        (-1,   "number can not less than 0"),
        (0,    ""),
        (1,    "I"),
        (3,    "III"),
        (4,    "IV"),
        (5,    "V"),
        (9,    "IX"),
        (10,   "X"),
        (14,   "XIV"),
        (40,   "XL"),
        (49,   "XLIX"),
        (50,   "L"),
        (90,   "XC"),
        (99,   "XCIX"),
        (100,  "C"),
        (400,  "CD"),
        (444,  "CDXLIV"),
        (500,  "D"),
        (900,  "CM"),
        (999,  "CMXCIX"),
        (1000, "M"),
        (1994, "MCMXCIV"),
        (2024, "MMXXIV"),
        (3999, "MMMCMXCIX"),
        (4000, "number can not greater than 3999"),
    ]

    solutions = [
        ("Solution    (greedy)      ", Solution()),
        ("SolutionV1  (lookup table)", SolutionV1()),
        ("SolutionV2  (pattern)     ", SolutionV2()),
        ("SolutionV3  (unary)       ", SolutionV3()),
    ]

    # ---------- Correctness ----------
    for name, sol in solutions:
        passed = 0
        fail_lines = []
        for n, expected in test_cases:
            got = sol.number_to_roman(n)
            if got == expected:
                passed += 1
            else:
                fail_lines.append(f"    FAIL {n} -> {got!r} (expected {expected!r})")
        status = "OK" if passed == len(test_cases) else "FAIL"
        print(f"[{status}] {name}  {passed}/{len(test_cases)} passed")
        for line in fail_lines:
            print(line)

    # ---------- Speed (timeit) ----------
    print("\n--- Benchmark (1000 calls per input, sum across positive cases) ---")
    numbers = [n for n, _ in test_cases if 0 <= n <= 3999]
    for name, sol in solutions:
        fn = sol.number_to_roman
        elapsed = timeit.timeit(
            lambda: [fn(n) for n in numbers],
            number=1000,
        )
        print(f"  {name}: {elapsed*1000:7.2f} ms")
