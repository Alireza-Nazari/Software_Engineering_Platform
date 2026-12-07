from abc import ABC, abstractmethod
from typing import final


class Report(ABC):
    @final
    def build(self, title: str) -> str:
        clean = title.strip()
        self._validate(clean)
        text = self._render(clean)
        self._after_build(text)
        return text

    @final
    def _validate(self, title: str) -> None:
        if not title:
            raise ValueError("title is blank")

    @abstractmethod
    def _render(self, title: str) -> str:
        raise NotImplementedError

    def _after_build(self, text: str) -> None:
        pass


class PlainReport(Report):
    def _render(self, title: str) -> str:
        return title


class BannerReport(Report):
    def _render(self, title: str) -> str:
        return f"[{title}]"

    def _after_build(self, text: str) -> None:
        print("built:", text)


if __name__ == "__main__":
    print(PlainReport().build("  Weekly  "))
    print("result:", BannerReport().build("  Weekly  "))
    try:
        BannerReport().build("   ")
    except ValueError as error:
        print("rejected:", error)
