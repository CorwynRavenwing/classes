class Solution:
    def canAliceWin(self, n: int) -> bool:
        
        def canCurrentPersonWin(n: int, size: n) -> int:
            if size > n:
                return False
            
            if n == 0:
                print(f'{n=}, who wins?')
                return None
            
            return not canCurrentPersonWin(
                n - size,
                size - 1
            )

        return canCurrentPersonWin(n, 10)

# NOTE: Acceptance Rate 43.6% (easy)

# NOTE: Accepted on first Run
# NOTE: Accepted on first Submit
# NOTE: Runtime 0 ms Beats 100.00%
# NOTE: Memory 19.15 MB Beats 59.13%
