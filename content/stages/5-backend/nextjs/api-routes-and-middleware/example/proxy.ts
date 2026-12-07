import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // A friendly alias: /tasks.json shows what /api/tasks returns.
  if (pathname === "/tasks.json") {
    return NextResponse.rewrite(new URL("/api/tasks", request.url));
  }

  // Writes need an API key header. (A teaching check, not real security.)
  if (WRITE_METHODS.has(request.method) && request.headers.get("x-api-key") !== "lab-key") {
    return Response.json({ error: "Missing or wrong x-api-key." }, { status: 401 });
  }

  // Pass the request on, and add a header to the response.
  const response = NextResponse.next();
  response.headers.set("x-proxy-saw", pathname);
  return response;
}

export const config = {
  matcher: ["/api/:path*", "/tasks.json"],
};
