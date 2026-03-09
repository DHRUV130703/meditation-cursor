"use client";

import { useEffect } from "react";
import { initPosthog } from "@/lib/telemetry/posthog-client";

export function PosthogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    initPosthog();
  }, []);

  return <>{children}</>;
}
