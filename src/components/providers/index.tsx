"use client";

import { CookieConsent } from "@/components/consent/cookieConsent";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import { QueryProvider } from "./queryProvider";
import { ThemeProvider } from "./themeProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <TooltipProvider>
        <QueryProvider>{children}</QueryProvider>
      </TooltipProvider>
      <Toaster richColors position="top-center" />
      <CookieConsent />
    </ThemeProvider>
  );
}
