import type { ReactNode } from "react";

import { Heading } from "@/components/ui/heading";
import { SETTINGS_SECTION } from "@/lib/constants/settingsLayout";

export function SettingsGroup({
  id,
  title,
  hint,
  children,
}: {
  id?: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={SETTINGS_SECTION}>
      <div>
        <Heading size="group">{title}</Heading>
        {hint && (
          <p className="text-muted-foreground mt-0.5 text-sm text-pretty">
            {hint}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}
