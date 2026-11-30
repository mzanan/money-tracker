import { cn } from "@/lib/utils";

export function FormSection({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={cn("grid min-w-0 gap-3", className)}>
      <legend className="text-eyebrow text-muted-foreground mb-2">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}
