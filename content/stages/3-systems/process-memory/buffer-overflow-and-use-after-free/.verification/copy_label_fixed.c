#include <stdbool.h>
#include <stdio.h>
#include <string.h>

static bool copy_label(char *dst, size_t capacity,
                       const char *src, size_t length) {
    if (dst == NULL || src == NULL || capacity == 0 || length >= capacity) {
        return false;
    }
    if (memchr(src, '\0', length) != NULL) {
        return false;  // Embedded zero would shorten the visible label.
    }
    memcpy(dst, src, length);
    dst[length] = '\0';
    return true;
}

int main(void) {
    char label[4] = "old";
    bool accepted = copy_label(label, sizeof label, "CAT", 3);
    printf("accepted=%d label=%s\n", (int)accepted, label);
    accepted = copy_label(label, sizeof label, "BIRD", 4);
    printf("accepted=%d label=%s\n", (int)accepted, label);
    return 0;
}
