#include <stdio.h>
#include <stdlib.h>

int main(void) {
    char *owner = malloc(4);
    if (owner == NULL) {
        return EXIT_FAILURE;
    }
    owner[0] = 'A';
    char *borrowed = owner;
    free(owner);
    owner = NULL;
    putchar(borrowed[0]);  // BUG: the borrowed allocation has ended.
    putchar('\n');
    return EXIT_SUCCESS;
}
