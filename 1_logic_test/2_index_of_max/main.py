"""
เขียบนโปรแกรมหา index ของตัวเลขที่มีค่ามากที่สุดใน list

[Input]
numbers: list of numbers

[Output]
index: index of maximum number in list

[Example 1]
input = [1,2,1,3,5,6,4]
output = 5

[Example 2]
input = []
output = list can not blank
"""

from functools import reduce

class Solution:
    # ------------------------------------------------------------
    # 01. Max + __getitem__ ผมชอบท่านี้สุด 🤙 (ทำ Optimize Memory) 
    # ------------------------------------------------------------
    # ท่านี้คือร่างอัปเกรดของท่า 03 คือให้ max() วนบนตัวเลข index โดยตรง 
    # แล้วเทียบค่าผ่าน __getitem__ ข้อดีคือเซฟ Memory กว่าเพราะไม่ต้องงอก Tuple ขึ้นมาใหม่
    # Performance: Time O(n) | Space O(1)
    # ------------------------------------------------------------
    def find_max_index_range_key(self, numbers: list) -> int | str:
        if not numbers:
            return "list can not blank"
        return max(range(len(numbers)), key=numbers.__getitem__)
    

    # ------------------------------------------------------------
    # 02. Basic Loop (ท่าเบสิก)
    # ------------------------------------------------------------
    # วนเช็คค่าทีละตัวไปเลยตรงๆ ใครมาอ่านก็เข้าใจ
    # Trick: ใช้ '>' เพื่อรับประกันว่าถ้าเจอค่า max ซ้ำกัน จะคืน index ของตัวแรกสุดเสมอ
    # Performance: Time O(n) | Space O(1)
    # ------------------------------------------------------------
    def find_max_index(self, numbers: list) -> int | str:
        if not numbers:
            return "list can not blank"

        max_index = 0
        for i in range(1, len(numbers)):
            if numbers[i] > numbers[max_index]:
                max_index = i
        return max_index

    # ------------------------------------------------------------
    # 03. Enumerate + Max (ท่า Pythonic)
    # ------------------------------------------------------------
    # จับคู่ (index, value) ด้วย enumerate แล้วให้ max() ช่วยเลือกคู่ที่ value สูงสุด
    # โค้ดสั้น อ่านง่าย และเร็วกว่าที่คิดเพราะ Logic ของ max() รันบน C เบื้องหลัง
    # Performance: Time O(n) | Space O(1) 
    # ------------------------------------------------------------
    def find_max_index_enumerate(self, numbers: list) -> int | str:
        if not numbers:
            return "list can not blank"
        return max(enumerate(numbers), key=lambda pair: pair[1])[0]

    # ------------------------------------------------------------
    # 04. Recursive (ท่านี้เขียนเอาเท่ 555)
    # ------------------------------------------------------------
    # ใช้หลักการ Call ตัวเองเพื่อหา max ไปเรื่อยๆ 
    # ใช้กับงานจริงไม่ได้ 55555 เพราะ Python มี Recursion Limit (~1,000) 
    # ถ้ารับ List ยาวๆ มา โปรแกรมจะพังด้วยข้อหา Stack Overflow ทันที
    # Performance: Time O(n) | Space O(n) (เปลือง Call Stack)
    # ------------------------------------------------------------
    def find_max_index_recursive(self, numbers: list) -> int | str:
        if not numbers:
            return "list can not blank"

        def helper(i: int) -> int:
            if i == 0:
                return 0
            prev_best = helper(i - 1)
            return i if numbers[i] > numbers[prev_best] else prev_best

        return helper(len(numbers) - 1)

    # ------------------------------------------------------------
    # 05. Reduce (ท่าสาย Functional) ท่านี้ Ai gen ให้ครับ 
    # ------------------------------------------------------------
    # ใช้ reduce ค่อยๆ พับ (fold) ค่าเปรียบเทียบไปเรื่อยๆ จนเหลือ index ที่ดีที่สุด
    # Performance: Time O(n) | Space O(1)
    # ------------------------------------------------------------
    def find_max_index_reduce(self, numbers: list) -> int | str:
        if not numbers:
            return "list can not blank"
        return reduce(
            lambda best, i: i if numbers[i] > numbers[best] else best,
            range(1, len(numbers)),
            0,
        )


if __name__ == "__main__":
    sol = Solution()
    test_cases = [
        [1, 2, 1, 3, 5, 6, 4],   # 5
        [],                      # "list can not blank"
        [10],                    # 0  (มีตัวเดียว)
        [3, 3, 3],               # 0  (ค่าซ้ำ -> คืนตัวแรก)
        [-5, -2, -9, -1],        # 3  (จำนวนลบ)
        [1, 5, 5, 2],            # 1  (ค่ามากสุดซ้ำ -> ตัวแรก)
    ]

    methods = [
        ("loop (หลัก)        ", sol.find_max_index),
        ("enumerate + max key", sol.find_max_index_enumerate),
        ("max + .index       ", sol.find_max_index_builtin),
        ("max(range, key=)   ", sol.find_max_index_range_key),
        ("recursive          ", sol.find_max_index_recursive),
        ("functools.reduce   ", sol.find_max_index_reduce),
    ]

    for name, fn in methods:
        print(f"--- {name} ---")
        for nums in test_cases:
            print(f"  input = {str(nums):<25} ->  {fn(nums)}")
        print()
