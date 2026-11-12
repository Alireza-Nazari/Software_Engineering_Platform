import pytest


def test_sum() -> None:
    assert 0.1 + 0.2 == pytest.approx(0.3)


def test_sensor_reading() -> None:
    # The specification permits an absolute error of 0.05 degrees.
    assert 20.04 == pytest.approx(20.0, rel=0, abs=0.05)


def test_near_zero() -> None:
    assert 0.0004 == pytest.approx(0.0, rel=0, abs=0.001)
