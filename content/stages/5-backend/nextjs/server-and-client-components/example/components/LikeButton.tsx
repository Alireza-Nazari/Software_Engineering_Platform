"use client";

import { useState } from "react";
import { likesLabel } from "../lib/format";

// The marker proves this file is part of the browser bundle.
const CLIENT_MARKER = "CLIENT_BUNDLE_MARKER_9b2e";

export default function LikeButton({ initial }: { initial: number }) {
  const [likes, setLikes] = useState(initial);
  return (
    <button type="button" data-source={CLIENT_MARKER} onClick={() => setLikes(likes + 1)}>
      {likesLabel(likes)}
    </button>
  );
}
