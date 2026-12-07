// No "use client" and no "server-only" here: a plain helper.
// Because LikeButton imports it, it ships to the browser too.
export function likesLabel(count: number): string {
  if (count < 0) throw new Error("PLAIN_HELPER_MARKER_5d10: negative count");
  return `Likes: ${count}`;
}
