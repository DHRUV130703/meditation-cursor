export function isDatabaseUnavailableError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    message.includes("can't reach database server") ||
    message.includes("connect econnrefused") ||
    message.includes("connection refused")
  );
}

export function allowDbFallback(): boolean {
  if (process.env.ALLOW_DB_FALLBACK === "true") return true;
  if (process.env.ALLOW_DB_FALLBACK === "false") return false;
  return process.env.NODE_ENV !== "production";
}
