import { Link } from "react-router";
import { useTitle } from "../lib/useTitle";

export default function NotFoundPage() {
  useTitle("Page not found");
  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="text-muted">
        There is nothing at this address. It may have moved, or the link may be
        mistyped.
      </p>
      <Link to="/" className="text-accent underline">
        Back to the start
      </Link>
    </section>
  );
}
