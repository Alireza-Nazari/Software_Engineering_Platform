MIN_ATTEMPT_MS = 100


def must_stop(wait_ms: int, remaining_ms: int) -> bool:
    return wait_ms + MIN_ATTEMPT_MS >= remaining_ms


def test_equality_boundary_stops() -> None:
    assert must_stop(100, 200)


def test_one_millisecond_more_retries() -> None:
    assert not must_stop(100, 201)


def test_no_time_even_without_wait() -> None:
    assert must_stop(0, 100)
