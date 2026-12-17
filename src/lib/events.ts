export type AreaRealtimeEvent =
  | {
      type: "trip.updated";
      areaId: string;
      tripId: string;
      timestamp: string;
    }
  | {
      type: "trip.location";
      areaId: string;
      tripId: string;
      lat: number;
      lng: number;
      lastLocationAt: string;
    }
  | {
      type: "complaint.created";
      areaId: string;
      complaintId: string;
      timestamp: string;
    }
  | {
      type: "complaint.updated";
      areaId: string;
      complaintId: string;
      timestamp: string;
    };

type Listener = (event: AreaRealtimeEvent) => void;

const globalBus = globalThis as unknown as {
  __neerusuddiEventBus?: Map<string, Set<Listener>>;
};

function getBus(): Map<string, Set<Listener>> {
  if (!globalBus.__neerusuddiEventBus) {
    globalBus.__neerusuddiEventBus = new Map();
  }
  return globalBus.__neerusuddiEventBus;
}

/** Publish a real-time event to all SSE subscribers for the given area. */
export function publishAreaEvent(event: AreaRealtimeEvent): void {
  const bus = getBus();
  const listeners = bus.get(event.areaId);
  if (!listeners) return;
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      // Ignore individual broken stream listeners
    }
  }
}

/** Subscribe to real-time events for an area; returns an unsubscribe callback. */
export function subscribeAreaEvents(
  areaId: string,
  listener: Listener
): () => void {
  const bus = getBus();
  let listeners = bus.get(areaId);
  if (!listeners) {
    listeners = new Set();
    bus.set(areaId, listeners);
  }
  listeners.add(listener);

  return () => {
    const current = bus.get(areaId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      bus.delete(areaId);
    }
  };
}
