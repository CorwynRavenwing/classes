class Solution:
    def firstMatchingIndex(self, s: str) -> int:
        
        rev_s = tuple(reversed(s))
        # print(f'{rev_s=}')

        for index, (a, b) in enumerate(zip(s, rev_s)):
            if (a == b):
                return index

        return -1

# NOTE: Acceptance Rate 81.8% (easy)

# NOTE: Accepted on first Run
# NOTE: Accepted on first Submit
# NOTE: Runtime 1 ms Beats 32.58%
# NOTE: Memory 19.02 MB Beats 83.80%
