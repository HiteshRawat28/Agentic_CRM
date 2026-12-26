import crypto from "node:crypto";
import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_STATE"
  | "RATE_LIMITED"
  | "PROVIDER_UNAVAILABLE"
  | "INTERNAL";

export interface ApiErrorDetail {
  field: string;
  issue: string;
}

export function createRequestId(): string {
  return crypto.randomUUID();
}

export function jsonData<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function jsonError(
  code: ApiErrorCode,
  message: string,
  status: number,
  options?: { details?: ApiErrorDetail[]; requestId?: string },
) {
  const requestId = options?.requestId ?? createRequestId();
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(options?.details ? { details: options.details } : {}),
        requestId,
      },
    },
    { status },
  );
}

export function extractRequestIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}
