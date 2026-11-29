import { useTitle } from "../lib/useTitle";

const REPO = "https://github.com/grvig/geographer";

function External({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="text-accent underline">
      {children}
    </a>
  );
}

export default function AboutPage() {
  useTitle("About");
  return (
    <article className="mx-auto w-full max-w-3xl space-y-8 px-6 py-10">
      <h1 className="text-3xl font-semibold">About Geographer</h1>
      <section className="space-y-2">
        <p>
          Geographer is a free, open-source way to learn the small things that
          give a place away: the shape of a bollard, the top of a kilometre
          marker, the back of a road sign. You walk around real street-level
          photos, and objects that are known clues are outlined. Hover one to
          see what it is and where it points.
        </p>
        <p>
          The objects are found and matched by comparing how they look with
          reference photos of each clue. Where the photo was taken is only used
          afterwards, to warn you when something looks like a clue from
          elsewhere. When the match isn't clear, the object is shown as unknown
          rather than guessed.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Credits</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Street-level imagery and the reference photos cut from it come from{" "}
            <External href="https://www.mapillary.com">Mapillary</External>{" "}
            contributors, under{" "}
            <External href="https://creativecommons.org/licenses/by-sa/4.0/">
              CC-BY-SA 4.0
            </External>
            . Every reference photo is credited to its creator in{" "}
            <External href={`${REPO}/blob/main/ATTRIBUTION.md`}>
              ATTRIBUTION.md
            </External>
            .
          </li>
          <li>
            Map tiles by{" "}
            <External href="https://openfreemap.org">OpenFreeMap</External>,
            from OpenMapTiles data, with map data ©{" "}
            <External href="https://www.openstreetmap.org/copyright">
              OpenStreetMap contributors
            </External>
            .
          </li>
          <li>
            Clue descriptions are written for this site. Guides that cover the
            same facts are linked from each clue as further reading.
          </li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Source and licences</h2>
        <p>
          The code is on <External href={REPO}>GitHub</External> under the MIT
          licence. The clue database and reference photos are under CC-BY-SA
          4.0.
        </p>
      </section>
    </article>
  );
}
