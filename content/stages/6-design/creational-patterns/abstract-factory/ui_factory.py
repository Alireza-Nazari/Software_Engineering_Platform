"""Two compatible UI product families; Python 3.13, standard library only."""

from abc import ABC, abstractmethod
from html import escape


class Button(ABC):
    @abstractmethod
    def render(self, label: str) -> str:
        raise NotImplementedError


class Panel(ABC):
    @abstractmethod
    def render(self, button: Button, label: str) -> str:
        raise NotImplementedError


class UIFactory(ABC):
    @abstractmethod
    def create_button(self) -> Button:
        raise NotImplementedError

    @abstractmethod
    def create_panel(self) -> Panel:
        raise NotImplementedError


class TextButton(Button):
    def render(self, label: str) -> str:
        return f"[{label}]"


class TextPanel(Panel):
    def render(self, button: Button, label: str) -> str:
        return f"Confirm: {button.render(label)}"


class HtmlButton(Button):
    def render(self, label: str) -> str:
        return f"<button>{escape(label)}</button>"


class HtmlPanel(Panel):
    def render(self, button: Button, label: str) -> str:
        return f"<section>{button.render(label)}</section>"


class TextFactory(UIFactory):
    def create_button(self) -> Button:
        return TextButton()

    def create_panel(self) -> Panel:
        return TextPanel()


class HtmlFactory(UIFactory):
    def create_button(self) -> Button:
        return HtmlButton()

    def create_panel(self) -> Panel:
        return HtmlPanel()


def confirmation(factory: UIFactory, label: str) -> str:
    button = factory.create_button()
    panel = factory.create_panel()
    return panel.render(button, label)


if __name__ == "__main__":
    print(confirmation(TextFactory(), "Save"))
    print(confirmation(HtmlFactory(), "Save"))
