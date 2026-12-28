import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-paper text-ink flex items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-line bg-card p-8 shadow-[0_12px_40px_rgba(24,24,27,0.06)]">
        <p className="font-mono text-xs tracking-wide text-muted">404</p>
        <h1 className="mt-2 text-2xl font-semibold">This page is not in the books</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          The studio, sales desk, stock room, and approval queue are all on the home screen.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-white"
        >
          Back to Text2ERP
        </Link>
      </div>
    </main>
  );
}
