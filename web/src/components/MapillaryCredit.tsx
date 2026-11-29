import { mapillaryImageUrl } from "../lib/links";

type Props = {
  imageId: string;
  creator?: string;
  // The test hides the link while you guess: Mapillary's page shows the place.
  linked?: boolean;
};

// Credit for a Mapillary image or a crop of one (CC-BY-SA 4.0 requires it).
export default function MapillaryCredit({
  imageId,
  creator,
  linked = true,
}: Props) {
  let author = "Mapillary contributor";
  if (creator) {
    author = creator;
  }
  return (
    <p className="text-xs text-muted">
      © {author},{" "}
      <a
        className="underline hover:text-ink"
        href="https://creativecommons.org/licenses/by-sa/4.0/"
        target="_blank"
        rel="noopener noreferrer"
      >
        CC-BY-SA 4.0
      </a>
      {linked && " · "}
      {linked && (
        <a
          className="underline hover:text-ink"
          href={mapillaryImageUrl(imageId)}
          target="_blank"
          rel="noopener noreferrer"
        >
          View on Mapillary
        </a>
      )}
    </p>
  );
}
