"use client";

import * as React from "react";
import type * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { cn } from "@/lib/cn";

export interface MapDeliveryPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  arrived?: boolean;
  selected?: boolean;
}

export interface MapAreaMarker {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  score: number;
}

export interface MapHeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
}

export interface AreaMapProps {
  center: [number, number]; // [lng, lat]
  zoom?: number;
  className?: string;
  deliveryPoints?: MapDeliveryPoint[];
  tankerPosition?: { lat: number; lng: number; label?: string } | null;
  pinnedPoint?: { lat: number; lng: number } | null;
  heatmapPoints?: MapHeatmapPoint[];
  areaMarkers?: MapAreaMarker[];
  fitAreaBounds?: boolean;
  flyToCenter?: [number, number] | null;
  flyToZoom?: number;
  showLegend?: boolean;
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  onAreaClick?: (slug: string) => void;
  onStopClick?: (id: string) => void;
}

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "&copy; OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function severityColor(score: number): string {
  if (score >= 5) return "#C8553D"; // terracotta (high)
  if (score >= 2) return "#D99A2B"; // amber (medium)
  return "#1B7F7A"; // teal (low)
}

export function AreaMap({
  center,
  zoom = 13.5,
  className,
  deliveryPoints = [],
  tankerPosition = null,
  pinnedPoint = null,
  heatmapPoints = [],
  areaMarkers = [],
  fitAreaBounds = false,
  flyToCenter = null,
  flyToZoom = 13.8,
  showLegend = false,
  onMapClick,
  onAreaClick,
  onStopClick,
}: AreaMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const mlRef = React.useRef<typeof maplibregl | null>(null);
  const stopMarkersRef = React.useRef<maplibregl.Marker[]>([]);
  const areaMarkersRef = React.useRef<maplibregl.Marker[]>([]);
  const tankerMarkerRef = React.useRef<maplibregl.Marker | null>(null);
  const tankerPosRef = React.useRef<{ lat: number; lng: number } | null>(null);
  const pinMarkerRef = React.useRef<maplibregl.Marker | null>(null);
  const animFrameRef = React.useRef<number | null>(null);
  const didFitBoundsRef = React.useRef(false);
  const [mapReady, setMapReady] = React.useState(false);

  const onMapClickRef = React.useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const onAreaClickRef = React.useRef(onAreaClick);
  onAreaClickRef.current = onAreaClick;
  const onStopClickRef = React.useRef(onStopClick);
  onStopClickRef.current = onStopClick;

  React.useEffect(() => {
    let cancelled = false;
    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const ml = await import("maplibre-gl");
      if (cancelled || !containerRef.current) return;

      ml.setWorkerUrl("/maplibre-gl-worker.mjs");
      mlRef.current = ml;
      const map = new ml.Map({
        container: containerRef.current,
        style: OSM_STYLE,
        center,
        zoom,
      });

      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");

      map.on("click", (e) => {
        if (onMapClickRef.current) {
          onMapClickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        }
      });

      map.on("load", () => {
        if (!cancelled) setMapReady(true);
      });

      mapRef.current = map;
    }

    init();

    return () => {
      cancelled = true;
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
      stopMarkersRef.current.forEach((m) => m.remove());
      areaMarkersRef.current.forEach((m) => m.remove());
      tankerMarkerRef.current?.remove();
      pinMarkerRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      didFitBoundsRef.current = false;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to detected area when flyToCenter changes
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !flyToCenter) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      map.jumpTo({ center: flyToCenter, zoom: flyToZoom });
    } else {
      map.flyTo({ center: flyToCenter, zoom: flyToZoom, duration: 900 });
    }
  }, [flyToCenter, flyToZoom, mapReady]);

  // Delivery point markers
  React.useEffect(() => {
    const map = mapRef.current;
    const ml = mlRef.current;
    if (!map || !ml || !mapReady) return;

    stopMarkersRef.current.forEach((m) => m.remove());
    stopMarkersRef.current = [];

    for (const dp of deliveryPoints) {
      const el = document.createElement("button");
      el.type = "button";
      el.title = dp.name;
      el.ariaLabel = `Delivery point: ${dp.name}`;
      el.style.width = dp.selected ? "18px" : "13px";
      el.style.height = dp.selected ? "18px" : "13px";
      el.style.borderRadius = "9999px";
      el.style.border = "2px solid #FBF9F4";
      el.style.boxShadow = "0 1px 4px rgba(18,38,31,0.35)";
      el.style.cursor = "pointer";
      el.style.backgroundColor = dp.arrived
        ? "#1F6E52"
        : dp.selected
          ? "#C8553D"
          : "#3E5954";

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onStopClickRef.current?.(dp.id);
      });

      const marker = new ml.Marker({ element: el })
        .setLngLat([dp.lng, dp.lat])
        .setPopup(new ml.Popup({ offset: 12 }).setText(dp.name))
        .addTo(map);
      stopMarkersRef.current.push(marker);
    }
  }, [deliveryPoints, mapReady]);

  // Severity-colored area pins (names shown on hover or click via Popup, no overlapping labels)
  React.useEffect(() => {
    const map = mapRef.current;
    const ml = mlRef.current;
    if (!map || !ml || !mapReady) return;

    areaMarkersRef.current.forEach((m) => m.remove());
    areaMarkersRef.current = [];

    if (areaMarkers.length === 0) return;

    const bounds = new ml.LngLatBounds();

    for (const area of areaMarkers) {
      bounds.extend([area.lng, area.lat]);

      const el = document.createElement("button");
      el.type = "button";
      el.ariaLabel = `${area.name} (Score ${area.score})`;
      el.style.width = "20px";
      el.style.height = "20px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = severityColor(area.score);
      el.style.border = "3px solid #FBF9F4";
      el.style.boxShadow = "0 2px 6px rgba(18,38,31,0.35)";
      el.style.cursor = "pointer";

      const popup = new ml.Popup({
        offset: 14,
        closeButton: false,
        closeOnClick: false,
      }).setText(`${area.name} · Score ${area.score}`);

      el.addEventListener("mouseenter", () => {
        popup.setLngLat([area.lng, area.lat]).addTo(map);
      });
      el.addEventListener("mouseleave", () => {
        popup.remove();
      });
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        popup.setLngLat([area.lng, area.lat]).addTo(map);
        onAreaClickRef.current?.(area.slug);
      });

      const marker = new ml.Marker({ element: el })
        .setLngLat([area.lng, area.lat])
        .addTo(map);
      areaMarkersRef.current.push(marker);
    }

    if (fitAreaBounds && !didFitBoundsRef.current) {
      didFitBoundsRef.current = true;
      map.fitBounds(bounds, {
        padding: 48,
        maxZoom: 13,
        duration: 0,
      });
    }
  }, [areaMarkers, fitAreaBounds, mapReady]);

  // Smoothly glide tanker marker over ~1000ms
  React.useEffect(() => {
    const map = mapRef.current;
    const ml = mlRef.current;
    if (!map || !ml || !mapReady) return;

    if (!tankerPosition) {
      tankerMarkerRef.current?.remove();
      tankerMarkerRef.current = null;
      tankerPosRef.current = null;
      return;
    }

    if (!tankerMarkerRef.current) {
      const el = document.createElement("div");
      el.setAttribute("aria-label", tankerPosition.label ?? "Water tanker");
      el.style.width = "24px";
      el.style.height = "24px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = "#1B7F7A";
      el.style.border = "3px solid #FBF9F4";
      el.style.boxShadow = "0 2px 8px rgba(11,59,60,0.45)";

      tankerMarkerRef.current = new ml.Marker({ element: el })
        .setLngLat([tankerPosition.lng, tankerPosition.lat])
        .addTo(map);
      tankerPosRef.current = { lat: tankerPosition.lat, lng: tankerPosition.lng };
      return;
    }

    const from = tankerPosRef.current ?? {
      lat: tankerPosition.lat,
      lng: tankerPosition.lng,
    };
    const to = { lat: tankerPosition.lat, lng: tankerPosition.lng };

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (
      reducedMotion ||
      (Math.abs(from.lat - to.lat) < 1e-6 && Math.abs(from.lng - to.lng) < 1e-6)
    ) {
      tankerMarkerRef.current.setLngLat([to.lng, to.lat]);
      tankerPosRef.current = to;
      return;
    }

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const duration = 1000;
    const start = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = easeOutCubic(t);
      const lat = from.lat + (to.lat - from.lat) * eased;
      const lng = from.lng + (to.lng - from.lng) * eased;
      tankerMarkerRef.current?.setLngLat([lng, lat]);
      tankerPosRef.current = { lat, lng };
      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  }, [tankerPosition, mapReady]);

  // Tapped pin marker
  React.useEffect(() => {
    const map = mapRef.current;
    const ml = mlRef.current;
    if (!map || !ml || !mapReady) return;

    if (!pinnedPoint) {
      pinMarkerRef.current?.remove();
      pinMarkerRef.current = null;
      return;
    }

    if (!pinMarkerRef.current) {
      const el = document.createElement("div");
      el.style.width = "16px";
      el.style.height = "16px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = "#C8553D";
      el.style.border = "2px solid #FBF9F4";
      el.style.boxShadow = "0 1px 4px rgba(18,38,31,0.4)";
      pinMarkerRef.current = new ml.Marker({ element: el })
        .setLngLat([pinnedPoint.lng, pinnedPoint.lat])
        .addTo(map);
    } else {
      pinMarkerRef.current.setLngLat([pinnedPoint.lng, pinnedPoint.lat]);
    }
  }, [pinnedPoint, mapReady]);

  // Clearly visible heatmap layer
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: heatmapPoints.map((p) => ({
        type: "Feature",
        properties: { weight: p.weight },
        geometry: {
          type: "Point",
          coordinates: [p.lng, p.lat],
        },
      })),
    };

    const existingSource = map.getSource("complaints-heat") as
      | maplibregl.GeoJSONSource
      | undefined;

    if (existingSource) {
      existingSource.setData(geojson);
      return;
    }

    if (heatmapPoints.length === 0) return;

    map.addSource("complaints-heat", {
      type: "geojson",
      data: geojson,
    });

    map.addLayer({
      id: "complaints-heat-layer",
      type: "heatmap",
      source: "complaints-heat",
      paint: {
        "heatmap-weight": ["get", "weight"],
        "heatmap-intensity": 1.6,
        "heatmap-radius": 34,
        "heatmap-opacity": 0.85,
        "heatmap-color": [
          "interpolate",
          ["linear"],
          ["heatmap-density"],
          0,
          "rgba(27, 127, 122, 0)",
          0.2,
          "rgba(27, 127, 122, 0.45)",
          0.5,
          "rgba(217, 154, 43, 0.78)",
          1,
          "rgba(200, 85, 61, 0.92)",
        ],
      },
    });
  }, [heatmapPoints, mapReady]);

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-[var(--radius-card)] border border-border bg-bg",
        className
      )}
    >
      <div ref={containerRef} className="h-full w-full" />
      {showLegend && (
        <div className="pointer-events-auto absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-[10px] border border-border bg-surface px-3 py-1.5 text-xs text-text shadow-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-terracotta" />
            High (5+)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D99A2B]" />
            Medium (2–4)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
            Low (0–1)
          </span>
        </div>
      )}
    </div>
  );
}
