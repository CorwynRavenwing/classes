class Solution:
    def resultingString(self, s: str) -> str:
        
        alphabet = 'abcdefghijklmnopqrstuvwxyz'

        ltr2num = lambda L: alphabet.index(L)
        num2ltr = lambda N: alphabet[N]

        adjacent_dist = lambda Dist: (
            (Dist == 1) or (Dist == 25)
        )
        adjacent_num = lambda An, Bn: (
            adjacent_dist(
                abs(An - Bn)
            )
        )
        adjacent = lambda A, B: (
            adjacent_num(
                ltr2num(A),
                ltr2num(B)
            )
        )

        stack = []
        for val in s:
            if stack:
                prior = stack.pop(-1)
                skip = adjacent(prior,val)
                # print(f'{prior},{val}: {skip}')
                if skip:
                    # print(f'  skip')
                    continue
                else:
                    stack.append(prior)
            stack.append(val)

        return ''.join(stack)

# NOTE: Acceptance Rate 59.9% (medium)

# NOTE: Accepted on first Run
# NOTE: Accepted on first Submit
# NOTE: Runtime 1207 ms Beats 5.79%
# NOTE: Memory 21.07 MB Beats 54.55%
