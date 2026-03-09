import { NextResponse } from "next/server";

export function ok<T>(data: T, requestId: string, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      "x-request-id": requestId
    }
  });
}

export function fail(
  message: string,
  status: number,
  requestId: string,
  details?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    {
      error: {
        message,
        ...(details ? { details } : {})
      }
    },
    {
      status,
      headers: {
        "x-request-id": requestId
      }
    }
  );
}
