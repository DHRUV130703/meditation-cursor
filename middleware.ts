import { NextRequest, NextResponse } from "next/server";

function withRequestId(response: NextResponse, requestId: string): NextResponse {
  response.headers.set("x-request-id", requestId);
  return response;
}

export function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const origin = request.headers.get("origin");
  const appOrigin = process.env.APP_ORIGIN;
  const isApi = request.nextUrl.pathname.startsWith("/api/");

  if (!isApi) {
    return withRequestId(NextResponse.next(), requestId);
  }

  if (request.method === "OPTIONS") {
    const response = new NextResponse(null, { status: 204 });
    response.headers.set("access-control-allow-methods", "GET,POST,OPTIONS");
    response.headers.set("access-control-allow-headers", "content-type,authorization,x-request-id");
    response.headers.set("access-control-allow-credentials", "true");
    if (origin && appOrigin && origin === appOrigin) {
      response.headers.set("access-control-allow-origin", appOrigin);
    }
    return withRequestId(response, requestId);
  }

  if (origin && appOrigin && origin !== appOrigin) {
    return withRequestId(
      NextResponse.json(
        {
          error: { message: "Origin blocked" }
        },
        { status: 403 }
      ),
      requestId
    );
  }

  const response = NextResponse.next();
  if (appOrigin) {
    response.headers.set("access-control-allow-origin", appOrigin);
  }
  response.headers.set("access-control-allow-credentials", "true");
  response.headers.set("vary", "origin");
  return withRequestId(response, requestId);
}

export const config = {
  matcher: ["/api/:path*"]
};
