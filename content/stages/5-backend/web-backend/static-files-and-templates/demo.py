"""Run with Python 3.13, Flask 3.1.2, and Jinja2 3.1.6; no live server."""

from pathlib import Path
from tempfile import TemporaryDirectory

from flask import Flask, Response, jsonify, render_template


def demonstrate() -> None:
    # Keep all temporary example files beside this script, then remove them.
    with TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
        root = Path(directory)
        (root / "static").mkdir()
        (root / "templates").mkdir()
        (root / "static" / "site.css").write_text(
            "body { font-family: sans-serif; }\n", encoding="utf-8"
        )
        (root / "templates" / "catalog.html").write_text(
            '<!doctype html><html lang="en"><head><title>Catalog</title>'
            '<link rel="stylesheet" href="{{ url_for(\'static\', filename=\'site.css\') }}">'
            '</head><body><h1>{{ name }}</h1></body></html>',
            encoding="utf-8",
        )
        app = Flask(
            __name__,
            static_folder=str(root / "static"),
            static_url_path="/static",
            template_folder=str(root / "templates"),
        )
        app.config["TESTING"] = True

        @app.get("/catalog/")
        def catalog() -> str:
            return render_template("catalog.html", name="Tea & <Mug>")

        @app.get("/api/catalog")
        def catalog_data() -> Response:
            return jsonify(name="Tea & <Mug>")

        with app.test_client() as client:
            page = client.get("/catalog/")
            print("page:", page.status_code, page.mimetype)
            print("escaped:", "Tea &amp; &lt;Mug&gt;" in page.text)
            print("css link:", 'href="/static/site.css"' in page.text)
            with client.get("/static/site.css") as css:
                print("css:", css.status_code, css.mimetype)
                print(css.get_data(as_text=True).strip())
                etag = css.headers["ETag"]
                print("cache-control:", css.headers["Cache-Control"])
            with client.get(
                "/static/site.css", headers={"If-None-Match": etag}
            ) as cached:
                print("unchanged:", cached.status_code, len(cached.data))
            api = client.get("/api/catalog")
            print("api:", api.status_code, api.mimetype)
            print("data:", api.get_json())
            print("template URL:", client.get("/templates/catalog.html").status_code)
            print("wrong CSS URL:", client.get("/catalog/static/site.css").status_code)


if __name__ == "__main__":
    demonstrate()
