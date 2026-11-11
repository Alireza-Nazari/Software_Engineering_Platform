class Renderer:
    def render(self, text: str) -> str:
        return text


class UpperMixin(Renderer):
    def render(self, text: str) -> str:
        result = super().render(text)
        return result.upper()


class TagMixin(Renderer):
    def render(self, text: str) -> str:
        result = super().render(text)
        return "note: " + result


class Report(UpperMixin, TagMixin):
    pass


class ReorderedReport(TagMixin, UpperMixin):
    pass


print([cls.__name__ for cls in Report.__mro__])
print(Report().render("go"))
print(ReorderedReport().render("go"))
