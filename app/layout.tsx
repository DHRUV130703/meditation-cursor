import type { Metadata } from "next";
import "./globals.css";
import { PosthogProvider } from "@/lib/telemetry/posthog-provider";

export const metadata: Metadata = {
  title: "Stillpoint | Meditation",
  description: "Minimal meditation app with session tracking and streak insights."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <PosthogProvider>{children}</PosthogProvider>
      </body>
    </html>
  );
}
