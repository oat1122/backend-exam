"""
เขียบนโปรแกรมหาจำนวนเลข 0 ที่ออยู่ติดกันหลังสุดของค่า factorial โดยห้ามใช้ function from math

[Input]
number: as an integer

[Output]
count: count of tailing zero as an integer

[Example 1]
input = 7
output = 1

[Example 2]
input = -10
output = number can not be negative
"""


# ------------------------------------------------------------
# 01. Brute Force (Calculate & Modulo 10)
# ------------------------------------------------------------
# วิธีแบบตรงไปตรงมา: หาค่า n! ให้เสร็จก่อน แล้วจับหาร 10 เรื่อยๆ เพื่อร่อนหาจำนวนเลข 0
# ข้อดี: Logic อ่านง่าย ตรงตามโจทย์เป๊ะ ใครมาอ่านก็เข้าใจ
# ข้อเสีย: ไม่เหมาะกับ Production อย่างยิ่ง เพราะถ้า n มีค่าใหญ่ (เช่น 1000!) 
# ตัวเลขผลลัพธ์จะทะลุไปถึงสองพันกว่าหลัก ทำให้ประมวลผลช้าและกิน Resource ไปเปล่าๆ
# Efficiency: Time O(n) | Space O(1) (แต่มี Overhead จากขนาด BigInt ของ Python)
# ------------------------------------------------------------
def count_trailing_zeros_v1(number):
    if number < 0:
        return "number can not be negative"

    # คำนวณ n! เอง (หลีกเลี่ยง math.factorial ตามโจทย์)
    fact = 1
    for i in range(2, number + 1):
        fact *= i

    # นับจำนวนครั้งที่หารด้วย 10 ลงตัว = จำนวน 0 ต่อท้าย
    count = 0
    while fact % 10 == 0 and fact != 0:
        count += 1
        fact //= 10
    return count


# ------------------------------------------------------------
# 02. Legendre's Formula (The Best Practice & Personal Favorite)
# ------------------------------------------------------------
# ท่านี้ผมชอบเป็นการส่วนตัวครับ อาศัยหลักคณิตศาสตร์: เลข 0 เกิดจากคู่คูณ 2 * 5 
# แต่ในแฟกทอเรียล ปริมาณตัวประกอบ 2 จะมีเยอะกว่า 5 เสมอ เราจึงนับแค่ตัวประกอบ 5 ก็พอ
# สูตรคือ: trailing_zeros = ⌊n/5⌋ + ⌊n/25⌋ + ⌊n/125⌋ + ...
# ข้อดี: ไวมาก สเกลได้ดีเยี่ยม ไม่ต้องไปหาค่า n! จริงๆ ให้เปลือง Memory
# Efficiency: Time O(log5 n) | Space O(1)
# ------------------------------------------------------------
def count_trailing_zeros_v2(number):
    if number < 0:
        return "number can not be negative"

    count = 0
    divisor = 5
    while divisor <= number:
        count += number // divisor   # นับจำนวนตัวที่หารด้วย divisor (5, 25, 125...) ลงตัว
        divisor *= 5                 
    return count


# ------------------------------------------------------------
# 03. String Manipulation (Quick & Dirty)
# ------------------------------------------------------------
# คำนวณค่า n! แล้วแปลงเป็น String เพื่อใช้ฟังก์ชันตัดตัว '0' ด้านขวาทิ้ง (rstrip)
# จากนั้นเอาความยาว String ก่อนและหลังมาลบกัน เพื่อหาจำนวนเลข 0 ที่หายไป
# ข้อดี: โค้ดสั้น อาศัยพลัง Built-in ทำให้อ่านง่ายมาก
# ข้อเสีย: แลกมากับ Performance ที่ตกขอบเหมือนท่าแรก แถมมี Overhead จากการ Cast Type
# Efficiency: Time O(n + d) เมื่อ d = จำนวนหลักของ n! | Space O(d)
# ------------------------------------------------------------
def count_trailing_zeros_string(number):
    if number < 0:
        return "number can not be negative"

    fact = 1
    for i in range(2, number + 1):
        fact *= i

    s = str(fact)
    return len(s) - len(s.rstrip('0'))


# ------------------------------------------------------------
# 04. Recursive Legendre (Elegant & Clean)
# ------------------------------------------------------------
# อีกหนึ่งท่าที่ผมมองว่าเท่และชอบเหมือนกัน เ
# ให้อยู่ในรูปสมการเวียนเกิด: f(n) = ⌊n/5⌋ + f(⌊n/5⌋)
# ข้อดีคือโค้ดดู Clean มาก และใช้งานได้จริง เพราะ Call Stack ลึกสุดแค่ O(log5 n) 
# ไม่มีปัญหาเรื่อง Recursion Limit (Stack Overflow)
# Efficiency: Time O(log5 n) | Space O(log5 n) จาก Recursion Stack
# ------------------------------------------------------------
def count_trailing_zeros_recursive(number):
    if number < 0:
        return "number can not be negative"
    if number < 5:
        return 0
    return number // 5 + count_trailing_zeros_recursive(number // 5)


# ------------------------------------------------------------
# 05. Pythonic (Generator Expression)
# ------------------------------------------------------------
# รัน Logic ของ Legendre's Formula เช่นเดิม แต่ใช้ท่าไม้ตายของ Python 
# คือ sum() + Generator Expression โค้ดที่ได้จะสั้นและดูเป็น Declarative
# Trick สำคัญ: ใช้ `number.bit_length()` เป็น Upper Bound ของจำนวนรอบที่ปลอดภัย 
# เพราะ 5^i โตเร็วกว่า 2^i แน่นอน ทำให้รัน Loop ได้อย่างมีประสิทธิภาพ
# Efficiency: Time O(log5 n) | Space O(1)
# ------------------------------------------------------------
def count_trailing_zeros_pythonic(number):
    if number < 0:
        return "number can not be negative"
    return sum(
        number // (5 ** i)
        for i in range(1, number.bit_length() + 1)
        if 5 ** i <= number
    )


if __name__ == "__main__":
    test_cases = [7, -10, 100, 1000]
    functions = [
        ("v1 (factorial + หาร 10)", count_trailing_zeros_v1),
        ("v2 (Legendre's Formula)", count_trailing_zeros_v2),
        ("string (rstrip)        ", count_trailing_zeros_string),
        ("recursive              ", count_trailing_zeros_recursive),
        ("pythonic (sum + genexp)", count_trailing_zeros_pythonic),
    ]

    for name, fn in functions:
        print(f"--- {name} ---")
        for n in test_cases:
            print(f"  input = {n:<5} ->  {fn(n)}")
        print()
