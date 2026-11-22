class Solution:
    def findSubtreeSizes(self, parent: List[int], s: str) -> List[int]:
        
        def getChildrenOf(
            parents: List[int],
            nodes: List[int],
            root: int
        ) -> Dict[int,List[int]]:
            childrenOf = {
                x: set()
                for x in nodes
            }
            for (C, P) in enumerate(parents):
                if C == root:
                    continue
                childrenOf[P].add(C)
            return childrenOf

        N = len(parent)
        nodes = range(N)
        root = 0

        childrenOf = getChildrenOf(parent, nodes, root)
        # print(f'{childrenOf=}')

        alphabet = 'abcdefghijklmnopqrstuvwxyz'
        letter2index = lambda L: alphabet.index(L)
        index2letter = lambda I: alphabet[I]

        nearestNode = [None] * len(alphabet)
        
        newParent = list(parent)    # copy old data in

        def scanNode(node: int, nearestNode: List[int]) -> None:
            thisLetter = s[node]
            thisIndex = letter2index(thisLetter)
            # print(f'{node}: "{thisLetter}"={thisIndex}')
            lastSeen = nearestNode[thisIndex]
            if lastSeen is not None:
                # print(f'  {lastSeen=}')
                newParent[node] = lastSeen
            newNearest = list(nearestNode)
            newNearest[thisIndex] = node
            newNearest = tuple(newNearest)
            for child in childrenOf[node]:
                scanNode(child, newNearest)
        
        scanNode(root, nearestNode)
        # print(f'{newParent=}')

        newChildren = getChildrenOf(newParent, nodes, root)
        # print(f'{newChildren=}')

        subtreeSize = [None] * N
        def getSubTreeSize(node: int) -> int:
            if subtreeSize[node] is None:
                answer = 1 + sum([
                    getSubTreeSize(child)
                    for child in newChildren[node]
                ])
                subtreeSize[node] = answer
            return subtreeSize[node]
        _ = getSubTreeSize(root)
        # print(f'{subtreeSize=}')

        return subtreeSize

# NOTE: Acceptance Rate 54.8% (medium)

# NOTE: Accepted after a frankly embarrassingly large number of Runs
# NOTE: Accepted on second Submit (Output Exceeded)
# NOTE: Runtime 2163 ms Beats 5.43%
# NOTE: Memory 239.84 MB Beats 5.43%
