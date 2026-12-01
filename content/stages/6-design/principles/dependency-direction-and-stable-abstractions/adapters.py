from typing import TextIO

from contracts import TextSink


class StreamSink(TextSink):
    def __init__(self, stream: TextIO) -> None:
        self.stream = stream

    def write(self, text: str) -> None:
        written = self.stream.write(text)
        if written != len(text):
            raise OSError("incomplete text write")
