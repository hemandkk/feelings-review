import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="bg-paper text-ink flex flex-1 flex-col items-center justify-center px-4">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <Link href="/" className="text-accent mt-4">
        Back to DevPulse
      </Link>
    </main>
  );
}
