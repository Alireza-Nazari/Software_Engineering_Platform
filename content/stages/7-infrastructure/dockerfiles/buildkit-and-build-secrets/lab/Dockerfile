# syntax=docker/dockerfile:1.10
FROM alpine:3.20 AS fetch
RUN --mount=type=secret,id=repo_token,required=true \
    test "$(cat /run/secrets/repo_token)" = 'demo-only-token' && \
    printf 'dependency prepared\n' > /receipt.txt
RUN test ! -e /run/secrets/repo_token
FROM alpine:3.20
COPY --from=fetch /receipt.txt /receipt.txt
CMD ["cat", "/receipt.txt"]
