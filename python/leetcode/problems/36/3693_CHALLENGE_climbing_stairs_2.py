class Solution:
    def climbStairs(self, n: int, costs: List[int]) -> int:
        
        # cost to get to end if already on step i
        @cache
        def DP(i: int) -> int:
            if i == n:
                # print(f'DP({i}): STOP')
                return 0
            # print(f'DP({i})')
            answers = []
            for j in range(i+1, i+3+1):
                try:
                    C = costs[j-1]
                except IndexError:
                    # print(f'DP({i}): {j=} OOB')
                    break
                diff = (j - i)
                S = diff * diff
                D = DP(j)
                answers.append(
                    C + S + D
                )
                # print(f'DP({i}): {j=} {diff=} {S=} {D=}')
            # print(f'DP({i}): {answers=}')
            return min(answers)
        
        return DP(0)

# NOTE: Acceptance Rate 65.7% (medium)

# NOTE: Accepted on third Run (missed non-recursive case; fencepost error)
# NOTE: Accepted on third Submit (Output Exceeded 2x [cache; no debug prints])
# NOTE: Runtime 1737 ms Beats 5.15%
# NOTE: Memory 237.04 MB Beats 12.34%
