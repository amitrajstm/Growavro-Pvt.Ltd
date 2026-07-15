export function ErrorReference({ reference }: { reference: string }) {
  return (
    <p className="text-xs text-muted-foreground">
      Error reference <span className="font-mono">{reference}</span>
    </p>
  );
}
