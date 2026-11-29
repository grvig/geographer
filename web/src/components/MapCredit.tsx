// Credit for the minimap's tiles and data, shown in the explorer's credit bar.
export default function MapCredit() {
  return (
    <p>
      Map{" "}
      <a className="underline hover:text-ink" href="https://openfreemap.org">
        OpenFreeMap
      </a>{" "}
      ©{" "}
      <a
        className="underline hover:text-ink"
        href="https://www.openmaptiles.org"
      >
        OpenMapTiles
      </a>{" "}
      ©{" "}
      <a
        className="underline hover:text-ink"
        href="https://www.openstreetmap.org/copyright"
      >
        OpenStreetMap contributors
      </a>
    </p>
  );
}
