# Fixes for content/stages/6-design/principles/open-closed/ (apply all)
1. Meyer reference: fix section to 'Chapter 3 Modularity, 3.3 Five principles: The Open-Closed principle' (2nd edition) OR Chapter 2 numbering for 1st edition. URL (archive.org objectorientedso00meye) is 1st edition 1988; make URL, version and section describe the same edition. Then set verified/verifiedAt or drop the entry.
2. Add a `rubric` (3-5 graded criteria) to design exercises 'wrong-seam' and 'where-to-stop' (keep model answers).
3. Reorder exercises.yaml: define-open-closed, exporter-registry, shape-seam, missing-return, spot-the-chain, engine-special-case, wrong-seam, where-to-stop. Fix intro text claiming order if needed.
4. Code laboratory example 1 protocol paragraph: rewrite into 3-4 short sentences: 'mypy checks the fit before the program runs. Python itself checks nothing at run time. quote() accepts any object and fails only when it calls cost_cents.'
5. Underneath: change 'OCP works in Python because method lookup happens at run time' to 'In Python the seam works because method lookup happens at run time (compiled languages get the same effect through virtual-method tables)'.
6. Stepper: remove the word 'Highlighted' or highlight the contract line like the golden lesson; show full shipping.py with imports at each step.
7. Mental model: remove repeated blockquote and power-strip simplification duplicated from Core explanation; replace with a 'diff test' (git diff on old files is empty) picture; state its simplification once.
8. Name the rule of three where the 'second edit' heuristic first appears; say lesson picks second edit for behavioral cases and why; link s6/principles/dry-and-the-wrong-abstraction; add to forwardRefs/usedLater if later in plan.
9. In practice: replace generic 'Web frameworks, test runners and editors...' with two concrete checked examples: pytest plugins via 'pytest11' entry-point group; Flask @app.route registry decorator. State versions checked.
10. Split lookup_order.py into two cells: MRO, and singledispatch registry/dispatch.
11. Length: estimatedMinutes 50 vs plan 40; trim duplication/tighten Underneath, or justify.
12. Figure 3: make <Figure> alt and inner mermaid alt identical text.
