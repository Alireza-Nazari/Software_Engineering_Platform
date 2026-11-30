import { SERVER_MARKER } from "../lib/books";

// No "use client" here: this is a server component. Panel receives it as children.
export default function Notes() {
  return <p>Notes are rendered on the server ({SERVER_MARKER.length} characters of server-only data).</p>;
}
