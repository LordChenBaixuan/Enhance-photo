"""Gabungkan sumber menjadi satu file ../index.html.
Jalankan dari folder src:  python build.py
"""
import base64, pathlib
here = pathlib.Path(__file__).parent
b64 = lambda name: base64.b64encode((here / name).read_bytes()).decode()
html = (here / "index.src.html").read_text(encoding="utf-8")
html = (html.replace("/*ENGINE*/", (here / "engine.js").read_text(encoding="utf-8"))
            .replace("/*DEMO*/", b64("contoh.jpg"))
            .replace("/*FONT*/", b64("Huxtable.otf")))
(here.parent / "index.html").write_text(html, encoding="utf-8")
print("Selesai: index.html diperbarui")
