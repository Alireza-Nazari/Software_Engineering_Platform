"""Run with Python 3.13 and Jinja2 3.1.6."""

from jinja2 import DictLoader, Environment, StrictUndefined, select_autoescape

templates = {
    "base.html": "<main>{% block content %}{% endblock %}</main>",
    "catalog.html": (
        '{% extends "base.html" %}{% block content %}<ul>'
        "{% for name in names %}<li>{{ name }}</li>"
        "{% else %}<li>No products</li>{% endfor %}"
        "</ul>{% endblock %}"
    ),
}
env = Environment(
    loader=DictLoader(templates),
    autoescape=select_autoescape(["html"]),
    undefined=StrictUndefined,
)
template = env.get_template("catalog.html")
print(template.render(names=["Tea & <Mug>", "Plate"]))
print(template.render(names=[]))
