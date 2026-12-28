import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  CancelMapillaryError,
  TransitionMode,
  Viewer,
  type Image as MapillaryImage,
  type TagComponent,
} from "mapillary-js";
import "mapillary-js/dist/mapillary.css";
import type { Detection } from "../data/shardSchema";
import type { Photo } from "../lib/sceneCrop";
import { toTags } from "./detectionTags";

export type ViewerImage = {
  id: string;
  // Analysis files are stored per sequence, so this picks the file to load.
  sequenceId: string;
  lat: number;
  lon: number;
  creator: string;
  // The photo the viewer loaded, for cutting out objects. null if not cached.
  photo: Photo | null;
};

type Props = {
  imageId: string;
  // Outlined in the current image, coloured by category id.
  detections?: Detection[];
  categoryColours?: Map<string, string>;
  onImageChange: (image: ViewerImage) => void;
  onBearingChange: (bearing: number) => void;
  // Called when the pointer moves onto or off an outline, with viewer pixels.
  onHover?: (hover: Hover | null) => void;
  // Called on click with the outline under the pointer, or null.
  onSelect?: (hit: Hover | null) => void;
};

export type Hover = { detectionId: string; x: number; y: number };

// People who ask their system for less motion get instant jumps between images
// instead of the animated walk.
function transitionMode() {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  if (reduce?.matches) {
    return TransitionMode.Instantaneous;
  }
  return TransitionMode.Default;
}

// MapillaryJS draws its logo as a link with no text, which a screen reader can
// only announce as "link". Its credit is drawn after the photo, so this watches
// for it. Returns the function that stops watching.
function nameLogoLink(container: HTMLElement) {
  const observer = new MutationObserver(() => {
    const logo = container.querySelector(
      "a.mapillary-attribution-icon-container:not([aria-label])",
    );
    logo?.setAttribute("aria-label", "Mapillary");
  });
  observer.observe(container, { childList: true, subtree: true });
  return () => observer.disconnect();
}

// MapillaryJS leaves fingers out of its click event, so taps are found here.
function onTap(canvas: HTMLElement, callback: (pixelPoint: number[]) => void) {
  let pointer = "";
  const handleDown = (event: PointerEvent) => {
    pointer = event.pointerType;
  };
  const handleClick = (event: MouseEvent) => {
    if (pointer !== "touch") {
      return;
    }
    const box = canvas.getBoundingClientRect();
    callback([event.clientX - box.left, event.clientY - box.top]);
  };
  canvas.addEventListener("pointerdown", handleDown);
  canvas.addEventListener("click", handleClick);
  return () => {
    canvas.removeEventListener("pointerdown", handleDown);
    canvas.removeEventListener("click", handleClick);
  };
}

const NO_DETECTIONS: Detection[] = [];
const NO_COLOURS = new Map<string, string>();

export default function MapillaryViewer(props: Props) {
  const { imageId, onImageChange, onBearingChange } = props;
  const detections = props.detections ?? NO_DETECTIONS;
  const categoryColours = props.categoryColours ?? NO_COLOURS;
  const accessToken = import.meta.env.VITE_MAPILLARY_TOKEN;
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  // The image the viewer is showing, so walking around does not trigger a reload.
  const shownIdRef = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImage = useEffectEvent((image: MapillaryImage) => {
    shownIdRef.current = image.id;
    setError(null);
    let photo: Photo | null = null;
    const element = image.image;
    if (element) {
      photo = {
        src: element.src,
        width: element.naturalWidth,
        height: element.naturalHeight,
      };
    }
    onImageChange({
      id: image.id,
      sequenceId: image.sequenceId,
      lat: image.lngLat.lat,
      lon: image.lngLat.lng,
      creator: image.creatorUsername,
      photo,
    });
  });
  const handleBearing = useEffectEvent(onBearingChange);
  // Only report hover changes, so moving within one outline doesn't re-render.
  const hoveredRef = useRef<string | null>(null);
  const handleHover = useEffectEvent((hover: Hover | null) => {
    const id = hover?.detectionId ?? null;
    if (id === hoveredRef.current) {
      return;
    }
    hoveredRef.current = id;
    const container = containerRef.current;
    if (container && id) {
      container.style.cursor = "pointer";
    } else if (container) {
      container.style.cursor = "";
    }
    props.onHover?.(hover);
  });
  const handleSelect = useEffectEvent((hit: Hover | null) => {
    props.onSelect?.(hit);
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !accessToken) {
      return;
    }
    const viewer = new Viewer({
      accessToken,
      container,
      // The minimap shows the heading, and zoom stays on the scroll wheel, so
      // the compass and zoom buttons would only cover the corner the map uses.
      component: { tag: true, bearing: false, zoom: false },
      transitionMode: transitionMode(),
    });
    const stopNaming = nameLogoLink(container);
    viewer.on("image", (event) => handleImage(event.image));
    viewer.on("pov", async () => {
      const pov = await viewer.getPointOfView();
      handleBearing(pov.bearing);
    });
    const tagIdAt = async (pixelPoint: number[]) => {
      const tags = viewer.getComponent<TagComponent>("tag");
      const ids = await tags.getTagIdsAt(pixelPoint);
      return ids[0] ?? null;
    };
    const hitAt = async (pixelPoint: number[]): Promise<Hover | null> => {
      const id = await tagIdAt(pixelPoint);
      if (!id) {
        return null;
      }
      const [x = 0, y = 0] = pixelPoint;
      return { detectionId: id, x, y };
    };
    viewer.on("mousemove", async (event) => {
      handleHover(await hitAt(event.pixelPoint));
    });
    viewer.on("mouseout", () => handleHover(null));
    viewer.on("click", async (event) => {
      handleSelect(await hitAt(event.pixelPoint));
    });
    const stopTaps = onTap(viewer.getCanvasContainer(), async (pixelPoint) => {
      handleSelect(await hitAt(pixelPoint));
    });
    viewerRef.current = viewer;
    return () => {
      stopNaming();
      stopTaps();
      viewer.remove();
      viewerRef.current = null;
      shownIdRef.current = null;
    };
  }, [accessToken]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || imageId === shownIdRef.current) {
      return;
    }
    viewer.moveTo(imageId).catch((reason: unknown) => {
      if (!(reason instanceof CancelMapillaryError)) {
        setError(`Image ${imageId} could not be loaded from Mapillary.`);
      }
    });
  }, [imageId, accessToken]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) {
      return;
    }
    const tags = viewer.getComponent<TagComponent>("tag");
    tags.removeAll();
    tags.add(toTags(detections, categoryColours));
  }, [detections, categoryColours, accessToken]);

  if (!accessToken) {
    return (
      <p role="alert" className="m-auto max-w-md p-6 text-center text-ink">
        The street-level viewer needs a Mapillary access token. Set
        VITE_MAPILLARY_TOKEN in web/.env.local and restart the dev server.
      </p>
    );
  }
  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {error && (
        <p role="alert" className="absolute inset-x-0 top-0 bg-red-900/90 p-2">
          {error}
        </p>
      )}
    </div>
  );
}
