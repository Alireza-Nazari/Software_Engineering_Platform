import unittest

from linked_queue import LinkedQueue


class QueueTests(unittest.TestCase):
    def test_fifo_and_duplicates(self) -> None:
        queue = LinkedQueue()
        for value in [4, -1, 4]:
            queue.enqueue(value)
            queue.check_invariants()
        for expected in [4, -1, 4]:
            self.assertEqual(queue.dequeue(), expected)
            queue.check_invariants()
        self.assertEqual(len(queue), 0)

    def test_empty_removal_preserves_state(self) -> None:
        queue = LinkedQueue()
        with self.assertRaises(IndexError):
            queue.dequeue()
        self.assertEqual(queue.snapshot(), [])
        self.assertEqual(len(queue), 0)

    def test_drain_then_refill(self) -> None:
        queue = LinkedQueue()
        queue.enqueue(10)
        self.assertEqual(queue.dequeue(), 10)
        queue.check_invariants()
        queue.enqueue(20)
        self.assertEqual(queue.dequeue(), 20)
        queue.check_invariants()

    def test_instances_are_independent(self) -> None:
        left, right = LinkedQueue(), LinkedQueue()
        left.enqueue(7)
        self.assertEqual(right.snapshot(), [])
        self.assertEqual(left.snapshot(), [7])

    def test_snapshot_is_detached(self) -> None:
        queue = LinkedQueue()
        queue.enqueue(3)
        snapshot = queue.snapshot()
        snapshot.append(99)
        self.assertEqual(queue.snapshot(), [3])
        self.assertEqual(len(queue), 1)


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(QueueTests)
    result = unittest.TestResult()
    suite.run(result)
    if not result.wasSuccessful():
        raise AssertionError(result.errors + result.failures)
    print(f"{result.testsRun} example tests passed")
