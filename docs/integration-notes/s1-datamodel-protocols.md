# Integration notes: s1-datamodel-protocols

## MasteryChecklist: long inline code overflows at 390 px (owner: data)

`src/components/data/MasteryChecklist.tsx`: a mastery item containing a long unbreakable inline
code token (for example `` `@functools.total_ordering` ``) widens the whole checklist past the
column at 390 px (page `scrollWidth` 396). Suggested fix: on the item text span add
`min-width: 0; overflow-wrap: anywhere;` (the label is a flex row, so the span needs
`min-width: 0` to shrink). Content workaround used meanwhile: avoid long code tokens in `mastery`.
