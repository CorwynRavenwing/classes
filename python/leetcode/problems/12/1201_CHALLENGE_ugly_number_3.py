class Solution:
    def nthUglyNumber(self, n: int, a: int, b: int, c: int) -> int:
        
        def divisible_g(factor: int) -> List[int]:
            num = 0
            while True:
                num += factor
                yield num
            # never exits
            pass
        
        def ugly_g() -> List[int]:
            # nonlocal a, b, c
            a_gen = divisible_g(a)
            b_gen = divisible_g(b)
            c_gen = divisible_g(c)

            prior_val = 0
            for val in heapq.merge(a_gen, b_gen, c_gen):
                if prior_val == val:
                    # print(f'SKIP')
                    continue
                prior_val = val
                yield val
        
        index = 0
        for val in ugly_g():
            index += 1
            if index == n:
                # print(f'HALT')
                break
            # print(f'[{index}]:{val}')
        return val

# NOTE: Acceptance Rate 33.6% (medium)

# NOTE: TLE
