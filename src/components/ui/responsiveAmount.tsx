export function ResponsiveAmount({
  full,
  compact,
}: {
  full: string;
  compact: string;
}) {
  return (
    <>
      <span className="sm:hidden">{compact}</span>
      <span className="hidden sm:inline">{full}</span>
    </>
  );
}
