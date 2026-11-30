"use client";

import { useState, type ReactNode } from "react";

// A client component that does not import its content: the content arrives as children.
export default function Panel({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section>
      <button type="button" onClick={() => setOpen(!open)}>
        {open ? "Hide" : "Show"} {title}
      </button>
      {open ? children : null}
    </section>
  );
}
