import { useEffect, useState } from "react";

type Props = {
  // [key, what it does]
  shortcuts: [string, string][];
};

// A "?" button, and the ? key, showing this page's keyboard shortcuts.
// Left out on touch screens, which have no keyboard and little room.
export default function ShortcutHelp({ shortcuts }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const typing = event.target instanceof HTMLInputElement;
      if (event.key === "?" && !typing) {
        setOpen((shown) => !shown);
      }
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label="Keyboard shortcuts"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="rounded-md border border-line bg-paper/95 px-3 py-1.5 text-sm hover:border-accent pointer-coarse:hidden"
      >
        ?
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Keyboard shortcuts"
          className="fixed top-16 left-3 z-30 w-72 rounded-md border border-line bg-paper/95 p-3 text-sm shadow-xl shadow-black/40"
        >
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {shortcuts.map(([key, action]) => (
              <div key={action} className="contents">
                <dt>
                  <kbd className="rounded-sm border border-line px-1.5">
                    {key}
                  </kbd>
                </dt>
                <dd>{action}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  );
}
