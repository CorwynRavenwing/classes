class Solution:
    def smallestUniqueSubarray(self, nums: List[int]) -> int:

        nums = tuple(nums)
        
        def isPossible(target: int) -> bool:
            # print(f'?({target}):')
            hashes = Counter()
            for A in range(len(nums)):
                B = A + target
                frag = nums[A:B]
                # print(f'  [{A}:{B}] len={len(frag)}')
                if len(frag) != target:
                    # print(f'    TOO SHORT')
                    break
                hashes[frag] += 1
            # print(f'  DEBUG: {hashes=}')
            ones = [
                frag
                for (frag, count) in hashes.items()
                if count == 1
            ]
            # print(f'?({target}): {len(ones)}')
            return len(ones) > 0

        L = 1
        left = isPossible(L)
        if left:
            print(f'Strange, {L=} is true')
            return L
        R = len(nums)
        right = isPossible(R)
        if not right:
            print(f'Strange, {R=} is false')
            return -1
        print(f'[{L},{R}] ({left},{right})')
        while L + 1 < R:
            M = (L + R) // 2
            mid = isPossible(M)
            print(f'[{L},{M},{R}] ({left},{mid},{right})')
            if mid:
                print(f'  True: replace Right')
                (R, right) = (M, mid)
            else:
                print(f'  False: replace Left')
                (L, left) = (M, mid)

        print(f'[{L},{R}] ({left},{right})')
        # R is now the lowest possible True value
        return R

# NOTE: Acceptance Rate 46.6% (HARD)

# NOTE: Memory Limit Exceeded for large inputs (test 707)
