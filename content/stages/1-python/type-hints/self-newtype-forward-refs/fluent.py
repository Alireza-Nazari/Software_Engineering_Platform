from typing import Self


class Label:
    def __init__(self, text: str) -> None:
        self.text = text

    def rename(self, text: str) -> Self:
        self.text = text
        return self

    @classmethod
    def blank(cls) -> Self:
        return cls("")


class WarningLabel(Label):
    def render(self) -> str:
        return f"Warning: {self.text}"


label = WarningLabel.blank()
renamed = label.rename("wet floor")
print(renamed.render())
print(renamed is label)
