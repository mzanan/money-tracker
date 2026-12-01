import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function DateField({
  id,
  label,
  value,
  onChange,
  min,
  required = true,
  variant = "filled",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  required?: boolean;
  variant?: React.ComponentProps<typeof Input>["variant"];
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        value={value}
        min={min}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        variant={variant}
      />
    </div>
  );
}
