"use client";

import posthog from "posthog-js";

let initialized = false;

export function initPosthog(): void {
  if (initialized) return;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    persistence: "localStorage",
    capture_pageview: false
  });
  initialized = true;
}

export function trackEvent(eventName: string, properties?: Record<string, unknown>): void {
  if (!initialized) return;
  posthog.capture(eventName, properties);
}
