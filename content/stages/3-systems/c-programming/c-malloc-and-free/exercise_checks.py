"""Compile and test this lesson's C exercises with Python 3.13 and local cc.

Usage: python3 exercise_checks.py zeros exercise.py
       python3 exercise_checks.py grow exercise.py
exercise.py defines a string named source containing the learner's C function.
Temporary source and executable files stay beside this checker and are removed.
"""
from pathlib import Path
import argparse
import os
import runpy
import subprocess
import tempfile

ALLOCATOR_PREFIX = r'''
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static int reject_allocation = 0;
static unsigned allocation_calls = 0;
void *lesson_malloc(size_t bytes) {
    ++allocation_calls;
    return reject_allocation ? NULL : malloc(bytes);
}
void *lesson_calloc(size_t count, size_t bytes) {
    ++allocation_calls;
    return reject_allocation ? NULL : calloc(count, bytes);
}
#define malloc lesson_malloc
#define calloc lesson_calloc
'''
ALLOCATOR_MAIN = r'''
#undef malloc
#undef calloc
int main(int argc, char **argv) {
    assert(argc == 2);
    if (strcmp(argv[1], "normal") == 0) {
        unsigned *a = make_zeros(1);
        unsigned *b = make_zeros(7);
        assert(a != NULL && b != NULL && a != b);
        assert(a[0] == 0);
        for (size_t i = 0; i < 7; ++i) {
            assert(b[i] == 0);
            b[i] = (unsigned)i + 1;
        }
        assert(a[0] == 0 && b[6] == 7);
        free(b);
        free(a);
    } else if (strcmp(argv[1], "zero") == 0) {
        assert(make_zeros(0) == NULL);
        assert(allocation_calls == 0);
    } else if (strcmp(argv[1], "overflow") == 0) {
        /* The exercised target must have unsigned wider than one byte. */
        assert(sizeof(unsigned) > 1);
        size_t too_many = SIZE_MAX / sizeof(unsigned) + 1;
        reject_allocation = 1;
        assert(make_zeros(too_many) == NULL);
        assert(allocation_calls == 0);
    } else if (strcmp(argv[1], "failure") == 0) {
        reject_allocation = 1;
        assert(make_zeros(4) == NULL);
        assert(allocation_calls == 1);
    } else {
        return EXIT_FAILURE;
    }
    return EXIT_SUCCESS;
}
'''
GROW_PREFIX = r'''
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static int reject_resize = 0;
static unsigned resize_calls = 0;
void *lesson_realloc(void *p, size_t bytes) {
    ++resize_calls;
    return reject_resize ? NULL : realloc(p, bytes);
}
#define realloc lesson_realloc
'''
GROW_MAIN = r'''
#undef realloc
int main(int argc, char **argv) {
    assert(argc == 2);
    size_t count = 2;
    int *values = malloc(count * sizeof *values);
    assert(values != NULL);
    values[0] = 11;
    values[1] = 22;
    if (strcmp(argv[1], "success") == 0) {
        assert(grow(&values, &count, 5));
        assert(count == 5);
        assert(values[0] == 11 && values[1] == 22);
        for (size_t i = 2; i < count; ++i) {
            assert(values[i] == 0);
        }
        assert(resize_calls == 1);
    } else {
        /* These paths must not end the original allocation's lifetime. */
        int *original = values;
        if (strcmp(argv[1], "failure") == 0) {
            reject_resize = 1;
            assert(!grow(&values, &count, 5));
            assert(resize_calls == 1);
        } else if (strcmp(argv[1], "overflow") == 0) {
            assert(sizeof(int) > 1);
            reject_resize = 1;
            assert(!grow(&values, &count, SIZE_MAX / sizeof *values + 1));
            assert(resize_calls == 0);
        } else if (strcmp(argv[1], "invalid") == 0) {
            assert(!grow(&values, &count, 0));
            assert(!grow(&values, &count, 1));
            assert(!grow(&values, &count, 2));
            assert(resize_calls == 0);
        } else {
            free(values);
            return EXIT_FAILURE;
        }
        assert(values == original);
        assert(count == 2);
        assert(values[0] == 11 && values[1] == 22);
    }
    free(values);
    return EXIT_SUCCESS;
}
'''
CASES = {
    "zeros": ("normal", "zero", "overflow", "failure"),
    "grow": ("success", "failure", "overflow", "invalid"),
}


def check_c(source: str, exercise: str, case: str) -> None:
    """Compile the actual submitted C and run one behavioral test case."""
    if exercise not in CASES or case not in CASES[exercise]:
        raise ValueError("Unknown exercise or test case")
    prefix, main = ((ALLOCATOR_PREFIX, ALLOCATOR_MAIN) if exercise == "zeros"
                    else (GROW_PREFIX, GROW_MAIN))
    directory = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory(prefix=".c-exercise-", dir=directory) as folder:
        work = Path(folder)
        code = work / "exercise.c"
        binary = work / "exercise"
        code.write_text(prefix + "\n" + source + "\n" + main)
        environment = {**os.environ, "TMPDIR": str(work)}
        compiled = subprocess.run(
            ["cc", "-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror",
             "-g", "-O1", "-fsanitize=undefined", "-fno-omit-frame-pointer",
             str(code), "-o", str(binary)], capture_output=True, text=True, timeout=30,
            env=environment,
        )
        assert compiled.returncode == 0, compiled.stderr
        result = subprocess.run([str(binary), case], capture_output=True,
                                text=True, timeout=10, env=environment)
        assert result.returncode == 0, result.stdout + result.stderr
        assert not result.stderr, result.stderr


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise", choices=CASES)
    parser.add_argument("submission", type=Path)
    args = parser.parse_args()
    namespace = runpy.run_path(str(args.submission), run_name="__submission__")
    source = namespace.get("source")
    if not isinstance(source, str):
        parser.error("The submission must define source as a string containing C code")
    for case in CASES[args.exercise]:
        check_c(source, args.exercise, case)
        print(f"PASS {case}")


if __name__ == "__main__":
    main()
