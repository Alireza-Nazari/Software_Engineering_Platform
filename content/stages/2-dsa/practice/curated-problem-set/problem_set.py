"""SE Academy: 150 original practice prompts, catalog version 1.0.0.

Python 3.13; standard library only; no network, file writes, or solution execution.
Run with --summary, --family arrays, or --show P046 --blind.

Conventions: zero-based indices; strings compare case-sensitively; sequences may
be empty unless a prompt says otherwise. Do not mutate inputs unless requested.
Graphs use vertices 0..n-1 and edge lists unless stated otherwise. A missing
path has distance None. Trees use nested (value, left, right) tuples with None
for an empty child; node values are unique unless stated otherwise. Linked-list
tasks use node indices and a next-index array; None marks the end. Intervals
are half-open [start, end), with start < end, unless a prompt says otherwise.
Unordered collections of answers may be returned in any order, without repeats.
Each example specifies one case, not a complete test suite. Derive and record
time and auxiliary-space costs, and add boundary tests, for every solution.
Levels: F = foundation, T = transfer, S = stretch; these are local estimates.
"""

from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import dataclass


CATALOG_TEXT = r"""
P001|search|F|linear search|First damaged parcel|Return the first index of target in a list of integers, or None if absent. Use a scan.|[8, 4, 8], target=8 -> 0; [] -> None
P002|search|F|binary search|Shelf lookup|For sorted distinct integers, return the target index or None. Halve the remaining search range.|[2, 6, 9], target=6 -> 1
P003|search|T|first occurrence|First matching label|Return the first index of target in a sorted integer list with duplicates, or None. Require logarithmic search time.|[1, 3, 3, 3, 8], target=3 -> 1
P004|search|T|last occurrence|Last matching label|Return the last index of target in a sorted integer list, or None, without scanning across duplicates.|[1, 3, 3, 8], target=3 -> 2
P005|search|F|lower bound|Insertion slot|Return the first index whose value is at least target in a sorted list; return len(values) if none exists.|[2, 4, 4, 7], target=4 -> 1
P006|search|T|upper bound|Count a label|Use lower and upper bounds to count target in a sorted list in logarithmic time.|[2, 4, 4, 7], target=4 -> 2
P007|search|T|binary search on answer|Daily parcel capacity|Positive parcel weights must ship in input order in at most d positive days. Find the smallest integer daily capacity; empty input needs zero.|weights=[3, 2, 4], d=2 -> 5
P008|search|T|binary search on answer|Machine speed|Each positive job size takes ceil(size/speed) hours, without sharing an hour between jobs. Given h >= number of jobs, find the smallest positive integer speed; input is nonempty.|jobs=[3, 6], h=3 -> 3
P009|search|S|binary search variant|Rotated inventory|Distinct sorted integers were rotated. Return the minimum in logarithmic time, or None for an empty list.|[7, 9, 1, 4] -> 1
P010|search|T|binary search boundary|Integer square root|For integer x >= 0, return the largest integer r with r*r <= x. Avoid floating point.|x=24 -> 4
P011|sort|F|bubble sort|Repair adjacent disorder|Return a sorted copy using adjacent swaps and stop after a pass with no swaps. Report the number of swaps too.|[3, 1, 2] -> ([1, 2, 3], 2)
P012|sort|F|selection sort|Choose the next parcel|Return a sorted copy by selecting the smallest remaining value for each position. Count value comparisons.|[3, 1, 2] -> ([1, 2, 3], 3)
P013|sort|F|insertion sort; stability|Nearly ordered tickets|Sort (priority, label) pairs by priority using insertion sort. Preserve original order among equal priorities.|[(2, 'a'), (1, 'b'), (2, 'c')] -> [(1, 'b'), (2, 'a'), (2, 'c')]
P014|sort|T|merge sort; divide and conquer|Merge shipment records|Implement merge sort for integers; return a new list. Explain the recursion tree and temporary storage.|[5, 1, 4, 1] -> [1, 1, 4, 5]
P015|sort|T|quicksort partition|Partition around a threshold|Rearrange an integer list in place into values below pivot followed by values at least pivot. Return the boundary index; internal order is unrestricted.|[4, 1, 3, 2], pivot=3 -> boundary 2, e.g. [1, 2, 4, 3]
P016|sort|S|quicksort pivot; worst case|Unlucky pivot audit|For distinct sorted input of length n, derive and compute the comparison count for quicksort that always picks the first value and compares it with every other value in its subproblem.|n=4 -> 6 comparisons
P017|sort|T|heap sort; sift down|Order with one array|Implement ascending in-place heap sort using a max heap and sift-down, without sorted or heapq.|[4, 1, 3, 2] -> [1, 2, 3, 4]
P018|sort|F|counting sort|Small rating scale|Given integers in 0..k inclusive, return sorted values using a frequency array. k is nonnegative.|[2, 0, 2, 1], k=2 -> [0, 1, 2, 2]
P019|sort|T|radix sort|Numeric label order|Sort nonnegative integers using stable base-10 least-significant-digit passes. Include zero and different digit lengths.|[20, 3, 11, 0] -> [0, 3, 11, 20]
P020|sort|T|bucket sort|Fractional measurements|For floats in [0, 1), distribute into max(1, n) equal-width buckets, insertion-sort each bucket, and concatenate. Discuss uneven bucket sizes.|[0.7, 0.1, 0.4] -> [0.1, 0.4, 0.7]
P021|sort|F|Timsort; sort keys|Scoreboard tie rules|Use Python sorting to order (name, score) by descending score, then ascending name. Explain why the input need not change.|[('Bo', 2), ('Ana', 2), ('Cy', 3)] -> [('Cy', 3), ('Ana', 2), ('Bo', 2)]
P022|sort|T|cmp_to_key|Largest joined label|Arrange nonempty digit strings to maximize their concatenation, comparing a+b with b+a. Return '0' if all digits are zero; empty input returns ''.|['9', '34', '3'] -> '9343'
P023|sort|T|divide and conquer|Crossing parcel pairs|Count index pairs i < j with values[i] > values[j] using a merge-based algorithm. Equal values do not count.|[3, 1, 2] -> 2
P024|sort|T|explicit stack; recursion conversion|Nested package total|Sum integers in arbitrarily nested lists using an explicit stack instead of recursion. Empty lists contribute zero.|[1, [2, [], [3]]] -> 6
P025|sort|T|tail recursion conversion|Countdown accumulator|For integer n >= 0, implement a tail-recursive sum of 1 through n using an accumulator, then convert it to a loop. Explain why the loop avoids growing Python's call stack.|n=4 -> 10 in both versions
P026|arrays|F|two pointers|Sorted pair budget|Given sorted integers and a target, return whether two distinct positions sum to target using inward-moving pointers.|[1, 3, 4, 8], target=7 -> True
P027|arrays|F|two pointers|Compact a sorted list|Remove duplicate values in place from a sorted list's prefix. Return the prefix length; values beyond that length do not matter.|[1, 1, 3, 3, 4] -> length 3, prefix [1, 3, 4]
P028|arrays|F|fixed sliding window|Best three-day total|Return the maximum sum of k consecutive integers, where 1 <= k <= n. Include all-negative inputs.|[-4, -2, -7], k=2 -> -6
P029|arrays|T|variable sliding window|Shortest sufficient batch|For positive integers and positive target, return the minimum length of a contiguous segment with sum at least target, or zero if absent.|[2, 1, 4, 2], target=6 -> 2
P030|arrays|T|variable sliding window|Distinct-character stretch|Return the length of the longest contiguous substring with no repeated character.|'abcaef' -> 5
P031|arrays|F|prefix sums|Many range totals|Preprocess integer values for sum queries [left, right). All bounds satisfy 0 <= left <= right <= n. Return answers in query order.|[3, -1, 5], queries=[(0, 2), (1, 3), (2, 2)] -> [2, 4, 0]
P032|arrays|T|difference array|Bulk seat adjustments|Start with n zeros. Each update (left, right, delta) adds delta on [left, right). Apply all valid updates and return the final array.|n=4, updates=[(0, 2, 3), (1, 4, -1)] -> [3, 2, -1, -1]
P033|arrays|F|fast and slow pointers|Loop in a route|Given a next-index array and a head index or None, determine whether repeatedly following next enters a cycle. Use constant auxiliary space.|next=[1, 2, 1], head=0 -> True
P034|arrays|T|fast and slow pointers|Loop entrance|Return the index where a route first enters a cycle, or None. Use the linked-list representation and constant auxiliary space.|next=[1, 2, 3, 1], head=0 -> 1
P035|arrays|T|monotonic stack|Next warmer reading|For each temperature return the number of positions until a strictly warmer value, or zero when none follows.|[20, 20, 23, 19] -> [2, 1, 0, 0]
P036|arrays|S|monotonic queue|Rolling peak|Return every window maximum for integers with 1 <= k <= n in linear total time.|[3, 1, 4, 2], k=2 -> [3, 4, 4]
P037|arrays|F|merge intervals|Combine reservations|Merge overlapping half-open intervals. Touching intervals remain separate. Return intervals ordered by start.|[(1, 4), (3, 6), (6, 8)] -> [(1, 6), (6, 8)]
P038|arrays|T|insert interval|Add a reservation|Insert one interval into an already sorted, disjoint interval list and merge overlaps. Touching intervals remain separate.|[(1, 3), (6, 8)], new=(2, 7) -> [(1, 8)]
P039|arrays|T|interval overlap sweep|Peak room use|Find the maximum number of simultaneous half-open reservations. Process an ending before a beginning at the same time.|[(1, 3), (2, 4), (3, 5)] -> 2
P040|arrays|F|cyclic sort|Restore numbered bins|Reorder a permutation of 0..n-1 in place by swapping each value toward its matching index. Count swaps.|[2, 0, 1] -> ([0, 1, 2], 2)
P041|arrays|T|Kadane|Best contiguous gain|Return the largest nonempty contiguous sum in a nonempty integer list. Empty subarrays are forbidden.|[-5, -2, -9] -> -2
P042|arrays|T|Boyer-Moore majority vote|Majority label|Return a value occurring more than n/2 times or None. Use a candidate pass, then verify it; empty input has no majority.|[2, 1, 2, 3] -> None
P043|arrays|T|Dutch national flag|Three parcel classes|Sort a list containing only 0, 1, 2 in place using three regions and one scan.|[2, 0, 1, 2, 0] -> [0, 0, 1, 2, 2]
P044|arrays|S|reservoir sampling|One item from a stream|Select one item uniformly from a nonempty finite stream with unknown length, using constant space. Prove each of n items has probability 1/n; test with an injected random generator.|stream=['a', 'b', 'c'] -> each item has probability 1/3
P045|arrays|S|sliding window limitations|Signed threshold counterexample|Find the shortest nonempty contiguous segment with sum at least a positive target when negative values are allowed. Use a quadratic baseline and explain why the positive-only window rule fails.|[1, -1, 3], target=3 -> 1
P046|strings|F|frequency maps|Count dispatch labels|Return each string label's count as a dictionary. Preserve order of first appearance; empty input returns an empty dictionary.|['red', 'blue', 'red'] -> {'red': 2, 'blue': 1}
P047|strings|T|two-sum hashing|Unsorted pair budget|Return whether two distinct positions in an unsorted integer list sum to target. Use a set of earlier values.|[4], target=8 -> False; [4, 4], target=8 -> True
P048|strings|T|anagram grouping|Rearranged labels|Group lowercase ASCII words that have equal letter counts. Group and member order are unrestricted; duplicates must be retained.|['tea', 'ate', 'tan'] -> [['tea', 'ate'], ['tan']]
P049|strings|T|rolling hash; Rabin-Karp|Matching windows|Return all starting indices of a nonempty pattern in text using a rolling hash. Verify characters on hash matches to handle collisions.|text='ababa', pattern='aba' -> [0, 2]
P050|strings|F|palindromes; two pointers|Mirror label|Return whether a string reads identically forward and backward. Treat every character literally; the empty string is a palindrome.|'ab ba' -> True
P051|strings|T|palindromes; center expansion|Count mirror spans|Count all nonempty palindromic substrings by positions using center expansion. Equal text at different positions counts separately.|'aaa' -> 6
P052|strings|T|KMP prefix function|Reusable border|For each prefix of a string, compute the length of its longest proper prefix that is also a suffix.|'ababa' -> [0, 0, 1, 2, 3]
P053|strings|T|KMP matching|Overlapping label matches|Use KMP to return every occurrence of a nonempty pattern in text, including overlaps.|text='aaaa', pattern='aa' -> [0, 1, 2]
P054|strings|F|longest common prefix|Shared directory label|Return the longest prefix common to every input string, or '' for an empty list.|['flower', 'flow', 'flight'] -> 'fl'
P055|strings|T|trie matching|Prefix count|Store lowercase words in a trie and count how many inserted words start with a query prefix. Repeated insertions count separately.|words=['car', 'cat', 'car'], prefix='ca' -> 3
P056|strings|S|trie matching|Single-letter wildcard|Determine whether any stored word matches a query where '.' matches exactly one character. Other characters match literally.|words=['cat', 'cart'], query='c.t' -> True
P057|strings|T|frequency map invariant|Same letter supply|Return whether two lowercase ASCII strings contain exactly the same letter multiplicities. Implement a count map, then compare with Counter.|'aab', 'abb' -> False
P058|strings|T|prefix sums; hashing|Signed target segments|Count nonempty contiguous integer segments whose sum equals target, including negative values and duplicate prefix sums.|[1, -1, 1], target=1 -> 3
P059|strings|T|frequency maps; sliding window|Anagram locations|Return starting indices of all substrings that are anagrams of a nonempty lowercase ASCII pattern.|text='abacb', pattern='ab' -> [0, 1]
P060|strings|S|string matching composition|Dictionary segmentation|Given a string and a set of nonempty words, return whether the string can be split into dictionary words. Words may repeat; empty text succeeds.|text='bluebirdblue', words={'blue', 'bird'} -> True
P061|trees|F|tree DFS|Leaf total|Return the sum of leaf values in a binary tree. An empty tree sums to zero; a leaf has no children.|(5, (2, None, None), (8, None, None)) -> 10
P062|trees|F|tree BFS|Layer labels|Return a list of value lists, one per tree depth, left to right. An empty tree returns [].|(5, (2, None, None), (8, None, None)) -> [[5], [2, 8]]
P063|trees|T|lowest common ancestor|Shared supervisor|Given a binary tree and two present distinct node values, return their lowest common ancestor's value. A node may be its own descendant.|tree=(5, (2, None, None), (8, None, None)), targets=(2, 8) -> 5
P064|trees|T|tree diameter|Longest tree route|Return the largest number of edges on a simple path in a binary tree. Empty and one-node trees have diameter zero.|(5, (2, None, None), (8, None, None)) -> 2
P065|trees|T|tree serialization|Tree round trip|Serialize a binary tree into a preorder list including None markers, then deserialize it. Explain why markers are necessary.|(2, None, (3, None, None)) -> [2, None, 3, None, None]
P066|trees|T|BST validation|Audit search-tree order|Check that every left descendant is strictly smaller and every right descendant strictly larger. Duplicate values are invalid.|(5, (2, None, (6, None, None)), None) -> False
P067|trees|S|tree DP|Nonadjacent tree rewards|Choose tree nodes of maximum total value without choosing both endpoints of any parent-child edge. Choosing nothing is allowed. Node values may repeat.|(5, (4, None, None), (4, None, None)) -> 8
P068|trees|T|BST inorder|Ranked tree value|For a valid BST and 1 <= k <= node count, return the kth smallest value using iterative inorder traversal.|(5, (2, None, None), (8, None, None)), k=2 -> 5
P069|trees|F|heapify; min heap|Heap audit|Determine whether an integer array obeys the binary min-heap parent-child property. Separately heapify a copy from scratch.|[1, 3, 2] -> True; [2, 1, 3] -> False
P070|trees|T|heap sift up and down|Parcel priority queue|Implement push and pop-min on a list-backed binary min heap. Empty pop raises IndexError.|push 4, push 1, push 3, pop, pop, pop -> 1, 3, 4
P071|trees|T|bounded heap|Largest k measurements|Return the k largest integers in descending order using a heap of at most k items, for 0 <= k <= n.|[5, 1, 5, 3], k=2 -> [5, 5]
P072|trees|T|heap merge|Combine sorted feeds|Merge k sorted integer lists into one sorted list using a heap. Empty feeds are allowed.|[[1, 4], [], [2, 3]] -> [1, 2, 3, 4]
P073|trees|S|two heaps|Running median|After each integer arrival return the median; for even counts use the arithmetic mean of the two middle values.|[4, 1, 7, 2] -> [4.0, 2.5, 4.0, 3.0]
P074|trees|T|Fenwick tree|Mutable range totals|Implement point additions and half-open range-sum queries on an initially zero length-n array using a Fenwick tree.|n=3, add(1, 4), add(2, 2), sum(1, 3) -> 6
P075|trees|S|segment tree|Mutable range minimum|Implement point assignment and minimum on nonempty half-open ranges using a segment tree. The initial integer array is nonempty.|values=[4, 2, 7], set(1, 6), min(0, 2) -> 4
P076|graphs|F|BFS shortest path|Fewest connections|Return the edge-count distance from source to target in an undirected unweighted graph, or None.|n=4, edges=[(0, 1), (1, 2)], source=0, target=2 -> 2
P077|graphs|F|DFS iterative and recursive|Reachable stations|Return all reachable vertices from source in a directed graph. Write recursive and explicit-stack DFS versions and compare results.|n=4, edges=[(0, 1), (1, 2)], source=0 -> {0, 1, 2}
P078|graphs|F|connected components|Separate networks|Count connected components in an undirected graph, including isolated vertices.|n=5, edges=[(0, 1), (2, 3)] -> 3
P079|graphs|T|Kahn topological sort|Build order|Return any topological order for a directed graph, or None if a cycle exists. Include isolated vertices.|n=3, edges=[(0, 2), (1, 2)] -> [0, 1, 2] is valid
P080|graphs|T|DFS topological sort|Finishing order|Produce a topological ordering with DFS states and finishing times, rejecting cycles. Explain why reversing finishing order works.|n=3, edges=[(0, 1), (1, 2)] -> [0, 1, 2]
P081|graphs|T|directed cycle detection|Circular prerequisite|Return whether a directed graph contains a cycle using unvisited, active, and finished states.|n=3, edges=[(0, 1), (1, 0)] -> True
P082|graphs|T|undirected cycle detection|Redundant cable|Given a simple undirected graph, detect a cycle while distinguishing the parent edge from a back edge.|n=3, edges=[(0, 1), (1, 2), (2, 0)] -> True
P083|graphs|T|Dijkstra|Cheapest nonnegative route|Return source-to-target distance in a directed graph with nonnegative integer edge weights, using a heap. Return None if unreachable.|n=3, edges=[(0, 1, 5), (0, 2, 1), (2, 1, 1)], source=0, target=1 -> 2
P084|graphs|S|Bellman-Ford|Credits on a route|Return all distances from source in a weighted directed graph, using None for unreachable vertices; instead return 'negative cycle' if a negative cycle is reachable from source.|n=3, edges=[(0, 1, 2), (1, 2, -3)], source=0 -> [0, 2, -1]
P085|graphs|S|Floyd-Warshall|All-pairs route table|Compute all-pairs shortest distances for a small directed weighted graph with no negative cycle. Use zero diagonal and None for unreachable pairs.|n=3, edges=[(0, 1, 2), (1, 2, 3)] -> [[0, 2, 5], [None, 0, 3], [None, None, 0]]
P086|graphs|S|A*; heuristic|Grid delivery route|Find shortest four-neighbor path length in a rectangular 0/1 grid using A* with Manhattan distance. 1 is blocked; start and goal are open. Return None if unreachable.|grid=[[0, 1], [0, 0]], start=(0, 0), goal=(1, 1) -> 2
P087|graphs|T|Kruskal; union-find|Cheapest connected wiring|Return minimum spanning-tree weight for an undirected weighted graph, or None if disconnected. For n <= 1 return zero.|n=3, edges=[(0, 1, 3), (1, 2, 1), (0, 2, 7)] -> 4
P088|graphs|T|Prim|Grow a wiring tree|Use Prim's algorithm and a heap to return minimum spanning-tree weight for an undirected weighted graph, or None if disconnected. For n <= 1 return zero. Compare the edges considered with Kruskal.|n=3, edges=[(0, 1, 3), (1, 2, 1), (0, 2, 7)] -> 4
P089|graphs|F|bipartite check|Two teams|Return whether an undirected graph can be colored with two colors so every edge joins different colors. Check all components.|n=3, edges=[(0, 1), (1, 2), (2, 0)] -> False
P090|graphs|S|strongly connected components; Kosaraju|Mutual reachability|Return groups of vertices mutually reachable in a directed graph using Kosaraju's two-pass algorithm. Explain the reversed-edge pass.|n=3, edges=[(0, 1), (1, 0), (1, 2)] -> [{0, 1}, {2}]
P091|graphs|S|strongly connected components; Tarjan|One-pass component trace|Trace Tarjan's discovery indices, low-link values, and active stack on the given graph, then identify its components. Explain each update.|vertices visited 0,1,2; edges 0->1, 1->2, 2->1 -> components {1,2} and {0}
P092|graphs|F|grid islands|Count land patches|Count four-neighbor connected groups of 1 cells in a rectangular 0/1 grid without changing input. Empty grid returns zero.|[[1, 0, 1], [1, 0, 0]] -> 2
P093|graphs|F|flood fill|Recolor a patch|Return a copy of a rectangular grid with the four-neighbor component containing a valid starting cell recolored. Equal old and new colors must terminate.|grid=[[1, 1], [1, 0]], start=(0, 0), color=2 -> [[2, 2], [2, 0]]
P094|graphs|T|union-find; path compression; rank|Incremental connections|Starting with n isolated vertices, report component count after each undirected edge insertion. Repeated edges must not reduce the count.|n=3, edges=[(0, 1), (0, 1), (1, 2)] -> [2, 2, 1]
P095|graphs|T|implicit graph; BFS|Dial adjustments|States are integers 0..m-1, m > 0. One move adds or subtracts one modulo m. Find fewest moves from start to goal without entering a forbidden set; endpoints are allowed.|m=6, start=0, goal=2, forbidden={1} -> 4
P096|dp|F|1D DP; climbing stairs|One- or three-step climb|Count ordered sequences of steps of size 1 or 3 that total n >= 0. The empty sequence is one way to reach zero.|n=4 -> 3
P097|dp|F|1D DP; house robber|Nonadjacent rewards|Choose nonadjacent values in an integer list to maximize their sum. Choosing nothing is allowed.|[4, 1, 5, 2] -> 9
P098|dp|T|1D DP; coin change|Fewest tokens|For distinct positive denominations and nonnegative amount, return the minimum number of unlimited tokens needed, or None if impossible.|coins=[1, 3, 4], amount=6 -> 2
P099|dp|T|coin change combinations|Token combinations|Count unordered ways to form a nonnegative amount from unlimited distinct positive denominations. The empty combination counts for amount zero.|coins=[1, 3], amount=4 -> 2
P100|dp|F|2D DP; grid paths|Paths around crates|Count paths from top-left to bottom-right moving right or down through 0 cells of a rectangular 0/1 grid. Blocked endpoints or empty grids yield zero.|[[0, 0], [1, 0]] -> 1
P101|dp|T|LCS|Shared subsequence length|Return the longest common subsequence length of two strings; a subsequence may skip characters while preserving order.|'abc', 'ac' -> 2
P102|dp|T|edit distance|Repair a label|Return minimum unit-cost insertions, deletions, and substitutions to turn one string into another.|'cat', 'cut' -> 1
P103|dp|T|0/1 knapsack|Pack one of each|Given positive item weights, nonnegative values, and capacity >= 0, maximize total value. Each item may be chosen once.|weights=[2, 3], values=[3, 5], capacity=4 -> 5
P104|dp|T|unbounded knapsack|Repeatable supplies|Given positive item weights, nonnegative values, and capacity >= 0, maximize total value with unlimited copies of each item. State why loop order matters.|weights=[2, 3], values=[3, 5], capacity=4 -> 6
P105|dp|T|longest increasing subsequence|Rising readings|Return the length of a strictly increasing subsequence of maximum length. First write quadratic DP, then improve with binary search.|[3, 1, 2, 2, 4] -> 3
P106|dp|T|partition DP|Equal-load split|Return whether nonnegative integers can be partitioned into two groups with equal sum. Empty groups are allowed.|[1, 5, 6] -> True
P107|dp|T|partition counting|Exact subset count|Count index subsets summing to target >= 0 for nonnegative input integers. Equal values at different indices remain distinct choices.|[0, 1, 1], target=1 -> 4
P108|dp|T|DP on strings|Dictionary split count|Count ways to split text into words from a set of nonempty strings. Word reuse is allowed and the empty text has one split.|text='aaaa', words={'a', 'aa'} -> 5
P109|dp|T|DP on strings; palindromes|Fewest mirror pieces|Return the minimum number of nonempty palindrome pieces covering a string in order. Empty input needs zero pieces.|'aab' -> 2
P110|dp|S|interval DP|Merge adjacent batches|Positive weights form a line. Merging two adjacent batches costs their combined weight. Find the minimum cost to merge all batches; fewer than two cost zero.|[2, 3, 4] -> 14
P111|dp|S|interval DP|Matrix chain cost|Given positive dimensions d of length at least two, matrix i has shape d[i] by d[i+1]. Minimize scalar multiplications over parenthesizations.|d=[2, 3, 4] -> 24
P112|dp|T|state compression|Small-memory edit distance|Compute unit-cost edit distance using two rows and O(min(m,n)) auxiliary space. Explain which previous values each update needs.|'abc', '' -> 3
P113|dp|S|bitmask DP|Assign distinct jobs|For an n by n nonnegative cost matrix with n <= 12, assign one distinct job to each worker at minimum total cost. Empty assignment costs zero.|[[4, 1], [2, 3]] -> 3
P114|dp|S|bitmask DP|Visit every station|For a complete directed nonnegative cost matrix with 2 <= n <= 12, start at 0, visit every other vertex once, and return to 0 at minimum cost.|[[0, 2, 4], [2, 0, 1], [4, 1, 0]] -> 7
P115|dp|T|memoization vs tabulation; optimal substructure|Count bounded jumps|From position 0 reach n using positive step sizes from a nonempty set. Compare top-down memoization and bottom-up tabulation; count ordered sequences.|steps={1, 2}, n=4 -> 5
P116|greedy|F|activity selection|Most appointments|Choose the largest possible number of nonoverlapping half-open intervals. Touching appointments are compatible; return the count.|[(0, 2), (1, 4), (2, 3)] -> 2
P117|greedy|T|exchange argument|Explain the first appointment|Prove that choosing a compatible appointment with earliest finish can begin an optimal maximum-count schedule. Apply the exchange to the example.|[(0, 3), (1, 2), (2, 4)] -> earliest finish (1, 2), optimal count 2
P118|greedy|T|when greedy fails|Token trap|Compare largest-denomination-first with an optimal solution for amount 12 using tokens 1, 5, 6, 9. Explain why local progress fails.|greedy [9, 1, 1, 1] has 4 tokens; optimum [6, 6] has 2
P119|greedy|T|weighted interval scheduling; DP|Valuable appointments|Each half-open interval has a nonnegative reward. Find maximum total reward for a compatible subset and show why earliest finish alone is insufficient.|[(0, 2, 2), (2, 4, 2), (0, 4, 9)] -> 9
P120|greedy|T|interval scheduling; heap|Allocate rooms|Return the minimum rooms needed for half-open intervals using sorted starts and a heap of end times. Touching meetings can reuse a room.|[(0, 2), (1, 3), (2, 4)] -> 2
P121|greedy|T|greedy exchange|Reduce waiting|Nonnegative job durations share one machine; all jobs are ready at time zero. Minimize sum of completion times and justify shortest-first order.|durations [3, 1, 2] -> run order by job index [1, 2, 0], total 10
P122|greedy|T|greedy merging; heap|Join files cheaply|Merge any two nonnegative file sizes at cost equal to their sum until one remains. Return minimum total cost; fewer than two files cost zero.|[2, 3, 8] -> 18
P123|greedy|S|Huffman coding|Prefix-free labels|Construct a binary Huffman code for positive symbol frequencies. Return codes and weighted bit length; use code '0' for a single symbol. Ties permit multiple answers.|{'a': 5, 'b': 2, 'c': 1} -> e.g. a:0, b:11, c:10; weighted length 11
P124|backtracking|F|subsets|Optional kit parts|Return every subset of a list of distinct labels. The empty input has one subset. Report output-sensitive time and space.|['a', 'b'] -> [[], ['a'], ['b'], ['a', 'b']]
P125|backtracking|T|permutations|Every dispatch order|Return all permutations of distinct labels without using itertools.permutations. Empty input has one empty permutation.|['a', 'b'] -> [['a', 'b'], ['b', 'a']]
P126|backtracking|F|combinations|Choose a crew|Return all k-element subsets of 1..n for integers 0 <= k <= n, each subset in ascending order.|n=3, k=2 -> [[1, 2], [1, 3], [2, 3]]
P127|backtracking|T|duplicate pruning|Repeated kit parts|Return unique subsets of an integer list that may contain duplicates. Explain which sibling choices can be skipped.|[1, 1] -> [[], [1], [1, 1]]
P128|backtracking|T|N-queens|Nonattacking towers|Count ways to place n queens on an n by n board with no shared row, column, or diagonal. n >= 1.|n=4 -> 2
P129|backtracking|S|Sudoku; constraint pruning|Complete a small grid|Solve a 4 by 4 Sudoku using digits 1..4 and 2 by 2 boxes; 0 is blank. Return any solution or None. Reject contradictory starting clues.|[[1,0,3,4],[3,4,0,2],[2,1,4,0],[0,3,2,1]] -> [[1,2,3,4],[3,4,1,2],[2,1,4,3],[4,3,2,1]]
P130|backtracking|T|word search|Trace a label on tiles|Return whether a word follows a four-neighbor path in a rectangular character grid without reusing a cell. Empty word succeeds.|grid=[['a','b'],['c','d']], word='abd' -> True
P131|backtracking|T|pruning; combination sum|Exact reusable kit|Return unique nondecreasing combinations of distinct positive sizes summing to target >= 0. Sizes may be reused; target zero yields one empty combination.|sizes=[2, 3], target=7 -> [[2, 2, 3]]
P132|backtracking|T|balanced construction|Balanced wrappers|Return all balanced parenthesis strings containing n pairs, n >= 0. Prune prefixes with more closing than opening symbols.|n=2 -> ['(())', '()()']
P133|backtracking|S|branch and bound|Two-bin imbalance|Partition positive integers into two bins to minimize the absolute difference of sums. Return that difference; avoid exploring symmetric bin assignments.|[2, 3, 7] -> 2
P134|backtracking|T|path enumeration; rollback|Simple delivery routes|List all simple source-to-target paths in a directed graph. Simple means no vertex repeats on one path; cycles may exist in the graph.|n=3, edges=[(0,1),(1,2),(0,2)], source=0, target=2 -> [[0,1,2],[0,2]]
P135|backtracking|S|search-state restoration|Sibling visit bug|A search for all simple paths from 0 to 4 in a five-vertex directed graph shares one visited set and never removes a vertex when returning. Identify the lost path and explain where to undo the mark.|edges 0->1, 0->2, 1->3, 2->3, 3->4; exploring 1 first loses [0,2,3,4]
P136|math|F|AND; OR; NOT; masks|Permission bits|For width w >= 1 and integers a,b in 0..2**w-1, return intersection, union, and width-limited complement of a.|w=3, a=5, b=3 -> (1, 7, 2)
P137|math|F|shifts; masks|Packed field|Extract k bits starting at bit offset s from a nonnegative integer x, where k,s >= 0 and bit 0 is least significant.|x=44, s=2, k=3 -> 3
P138|math|F|counting bits|Set-bit count|Count 1 bits in a nonnegative integer by repeatedly clearing its lowest set bit. Compare with int.bit_count.|x=13 -> 3
P139|math|F|power of two|Single-bit capacity|Return whether integer n is a positive power of two using a bitwise test. Zero and negatives must return False.|n=16 -> True; n=0 -> False
P140|math|T|XOR tricks|One unmatched label|Every integer appears twice except one that appears once. Recover the singleton using constant auxiliary space.|[7, 2, 7] -> 2
P141|math|T|two's complement|Decode a signed byte|Given width w >= 1 and unsigned bits x in 0..2**w-1, return the signed two's-complement value represented by those bits.|w=8, x=253 -> -3
P142|math|F|Euclid; GCD; LCM|Shared repetition period|For nonnegative integers a,b, compute gcd with Euclid and lcm without floating point. Define gcd(0,0)=0 and lcm=0 if either input is zero.|a=6, b=8 -> gcd 2, lcm 24
P143|math|T|sieve of Eratosthenes|Prime parcel numbers|Return all primes at most n for integer n >= 0 using a sieve. Begin marking a prime's multiples at its square.|n=10 -> [2, 3, 5, 7]
P144|math|F|modular arithmetic|Circular clock difference|For period m > 0 and integer times a,b, return the smallest nonnegative forward distance from a to b modulo m.|m=12, a=10, b=3 -> 5
P145|math|T|fast exponentiation|Large modular power|Compute a**e modulo m by repeated squaring for integer a, e >= 0, m > 0, without building a**e. Compare with three-argument pow.|a=3, e=5, m=7 -> 5
P146|math|T|combinatorics|Crew count|Compute the binomial coefficient choosing k objects from n for 0 <= k <= n, with exact integer arithmetic and without factorials.|n=5, k=2 -> 10
P147|math|T|probability; enumeration|Two-die threshold|For two independent fair s-sided dice labeled 1..s, return the exact probability their sum is at least t as a reduced numerator-denominator pair.|s=3, t=5 -> (1, 3)
P148|math|T|probability; reservoir proof|Survival of an old sample|A size-one reservoir selects item i with probability 1/i and later replaces at step j with probability 1/j. Derive the chance item i survives through n.|i=2, n=5 -> (1/2)*(2/3)*(3/4)*(4/5)=1/5
P149|math|T|bitmasks; subsets|Enumerate submasks|Return every nonnegative submask of integer mask >= 0, including zero, without testing all integers through mask.|mask=5 -> [5, 4, 1, 0]
P150|math|S|modular arithmetic; prefix counts|Divisible contiguous totals|Count nonempty integer subarrays whose sum is divisible by positive k using counts of prefix remainders. Include negative values.|values=[2, -2, 3], k=3 -> 3
"""


@dataclass(frozen=True)
class Problem:
    id: str
    family: str
    level: str
    pattern: str
    title: str
    prompt: str
    example: str


def load_problems() -> list[Problem]:
    rows = [line.split("|") for line in CATALOG_TEXT.strip().splitlines()]
    if any(len(row) != 7 or any(not part.strip() for part in row) for row in rows):
        raise ValueError("Each problem needs seven nonempty fields")
    problems = [Problem(*row) for row in rows]
    if [p.id for p in problems] != [f"P{i:03}" for i in range(1, 151)]:
        raise ValueError("Expected unique, ordered IDs P001 through P150")
    if any(p.level not in {"F", "T", "S"} for p in problems):
        raise ValueError("Unknown difficulty level")
    return problems


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--summary", action="store_true")
    mode.add_argument("--show", metavar="ID")
    mode.add_argument("--family", metavar="NAME")
    parser.add_argument("--blind", action="store_true", help="Hide title and pattern hints")
    args = parser.parse_args()
    problems = load_problems()
    if args.summary:
        print(f"{len(problems)} problems")
        for family, count in Counter(p.family for p in problems).items():
            print(f"{family}: {count}")
        return
    selected = [p for p in problems if
                (not args.show or p.id == args.show.upper()) and
                (not args.family or p.family == args.family)]
    if not selected:
        parser.error("No matching problem or family")
    for problem in selected:
        print(problem.id if args.blind else
              f"{problem.id} [{problem.level}] {problem.title} ({problem.pattern})")
        print(problem.prompt)
        print(f"Example: {problem.example}")
        print()


if __name__ == "__main__":
    main()
