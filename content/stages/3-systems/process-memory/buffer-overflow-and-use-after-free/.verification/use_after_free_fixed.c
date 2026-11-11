#include <stdio.h>
#include <stdlib.h>

int main(void) {
    char *owner = malloc(4);
    if (owner == NULL) {
        return EXIT_FAILURE;
    }
    owner[0] = 'A';
    char *borrowed = owner;
    putchar(borrowed[0]);  // BUG: the borrowed allocation has ended.
    putchar('\n');
    free(owner);
    owner = NULL;
    return EXIT_SUCCESS;
}
