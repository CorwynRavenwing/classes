class Solution:
    def busiestServers(self, k: int, arrival: list[int], load: list[int]) -> list[int]:
        
        handled = [0] * k
        free_servers = list(range(k))   # start with all servers
        busy_until = []     # start with nothing being busy

        def mark_servers_free(time: int) -> None:
            # print(f'MSF({time}):')
            while busy_until:
                (free_time, server) = busy_until[0]
                if free_time > time:
                    break
                _ = busy_until.pop(0)
                bisect.insort(free_servers, server)
                # print(f'  free {server=}')
            return
        
        def next_free_server(i: int) -> int:
            # print(f'NFS({i})')
            if not free_servers:
                return None
            i %= k
            index = bisect.bisect_left(free_servers, i)
            N = len(free_servers)
            # print(f'  bisect found {index=}')
            if index >= N:
                index = 0
                # print(f'    ROLLOVER {index=}')
            server = free_servers[index]
            # print(f'  {server=}')
            return server

        def use_server(server: int, finish_time: int) -> None:
            # print(f'USE({server=}, {finish_time=})')
            handled[server] += 1
            use_record = (finish_time, server)
            bisect.insort(busy_until, use_record)
            free_servers.remove(server)
            return
        
        def handle_request(i: int, time: int, duration: int) -> None:
            # print()
            # print(f'HR {i=} {time=} {duration=}')
            mark_servers_free(time)
            server = next_free_server(i)
            # print(f'  {server=}')
            if server is None:
                # print(f'    DROP')
                return
            finish_time = time + duration
            use_server(server, finish_time)
        
        for (i, (time, duration)) in enumerate(zip(arrival, load)):
            handle_request(i, time, duration)
        
        # print(f'{handled=}')
        
        max_handled = max(handled)
        answers = [
            i
            for (i, N) in enumerate(handled)
            if N == max_handled
        ]
        return answers

# NOTE: Acceptance Rate 47.8% (HARD)

# NOTE: Accepted on third Run (logic errors)
# NOTE: Accepted on second Submit (Output Exceeded)
# NOTE: Runtime 3162 ms Beats 5.07%
# NOTE: Memory 45.67 MB Beats 54.05%
