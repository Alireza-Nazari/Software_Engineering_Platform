#include <stdio.h>
#include <stdlib.h>

int main(void) {
    const size_t capacity = 4;
    char *buffer = malloc(capacity);
    if (buffer == NULL) {
        return EXIT_FAILURE;
    }
    for (size_t i = 0; i <= capacity; ++i) {  // BUG: includes index 4.
        buffer[i] = 'A';
    }
    puts("filled four bytes");
    free(buffer);
    return EXIT_SUCCESS;
}
