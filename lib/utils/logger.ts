export function logInfo(event: string, data: Record<string, unknown>): void {
  // Structured logs for Vercel/SIEM ingestion.
  console.info(JSON.stringify({ level: "info", event, ...data }));
}

export function logError(event: string, data: Record<string, unknown>): void {
  console.error(JSON.stringify({ level: "error", event, ...data }));
}
