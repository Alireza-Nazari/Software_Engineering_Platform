"use client";

import { useState } from "react";

export default function CatalogNote() {
  const [note, setNote] = useState("");
  return (
    <label>
      Reading note
      <input value={note} onChange={(event) => setNote(event.target.value)} />
    </label>
  );
}
