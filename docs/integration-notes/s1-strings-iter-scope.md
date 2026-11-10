# Integration notes: s1-strings-iter-scope

No shared files were edited. Requests for other owners:

1. **MemoryDiagram (foundation): long `str`/`bytes` objects at 390 px.** A str object drawn with
   12 single-character cells (lesson `s1/strings/string-literals`, figure "A normal and a raw
   literal…") is wider than the column at 390 px; the figure canvas scrolls horizontally inside
   its own box (no page overflow), but the end of the object is hidden until scrolled. Suggest:
   wrap `items` onto several rows, or shrink cell width, when an object has more than ~8 items
   and the compact layout is active.
2. **verify-code (runners):** these lessons print non-ASCII and invisible characters (U+200B,
   U+FEFF, U+FFFD, combining marks, a C1 control `\x82`). Compare outputs as exact code-point
   sequences, without Unicode normalization or whitespace trimming other than trailing newlines.
3. **RunnableCell in Pyodide (runners):** a cell that inspects `sys.stdout.encoding` cannot rely on
   it; the lesson avoids it. If the runner replaces `sys.stdout`, consider giving the replacement
   an `encoding = "utf-8"` attribute so such code behaves as in a terminal.
