"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNumberFormat } from "@/hooks/useNumberFormat";

export function NumberFormatCard() {
  const { preference, setPreference, example } = useNumberFormat();
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="grid gap-1">
          <Label htmlFor="number-format">Number format</Label>
          <p
            id="number-example"
            className="text-muted-foreground text-xs tabular-nums"
            aria-live="polite"
          >
            {preference === "auto" ? "Browser" : "Example"} · {example} USD
          </p>
        </div>
        <Select value={preference} onValueChange={setPreference}>
          <SelectTrigger
            id="number-format"
            aria-describedby="number-example"
            className="min-w-32 tabular-nums"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Automatic</SelectItem>
            <SelectItem value="comma">1.234,56</SelectItem>
            <SelectItem value="dot">1,234.56</SelectItem>
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  );
}
