import { Link, useRouteError } from "react-router";

// Shown inside the layout when a page fails to load or crashes, most often
// because the site was updated while it was open and an old file is gone.
export default function ErrorPage() {
  const error = useRouteError();
  console.error(error);
  return (
    <section
      role="alert"
      className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16"
    >
      <h1 className="text-3xl font-bold">This page didn't load</h1>
      <p className="text-stone-400">
        Reloading usually fixes it. If it keeps happening, the problem is on our
        side.
      </p>
      <div className="flex gap-4">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded border border-stone-600 px-3 py-1 hover:border-accent"
        >
          Reload
        </button>
        <Link to="/" className="self-center text-accent underline">
          Back to the start
        </Link>
      </div>
    </section>
  );
}
