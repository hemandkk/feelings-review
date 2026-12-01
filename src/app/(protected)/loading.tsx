export default function ProtectedLoading() {
  return (
    <div className="space-y-3" aria-live="polite">
      <div className="bg-line h-8 w-48 animate-pulse rounded" />
      <div className="bg-line h-28 animate-pulse rounded-3xl" />
    </div>
  );
}
