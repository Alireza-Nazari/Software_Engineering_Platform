from report import render


class Record:
    def __init__(self, name: str) -> None:
        self.name = name

    def summary(self) -> str:
        return render(self)
