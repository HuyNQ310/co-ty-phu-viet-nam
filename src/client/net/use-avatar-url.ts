import { useEffect, useRef, useState } from "react";
import type { Seat } from "../../shared/engine/index.js";
import type {
  LobbyState,
  RoomCredentials,
} from "../../shared/protocol/index.js";
import type { RoomIdentity } from "./room.js";

type CacheEntry = {
  key: string;
  url: string;
};

export function useRoomFaceUrls(
  credentials: RoomCredentials | null,
  lobby: LobbyState | null,
  you: RoomIdentity | null,
): Partial<Record<Seat, string | null>> {
  const [urls, setUrls] = useState<Partial<Record<Seat, string | null>>>({});
  const cacheRef = useRef<Partial<Record<Seat, CacheEntry>>>({});

  const canRead = Boolean(
    credentials &&
      you &&
      (you.seat !== null ||
        !lobby?.locked ||
        lobby.waiting.some(
          (member) => member.id === you.member && member.approved,
        )),
  );

  const v0 = lobby?.seats[0]?.appearance.faceVersion ?? null;
  const v1 = lobby?.seats[1]?.appearance.faceVersion ?? null;
  const v2 = lobby?.seats[2]?.appearance.faceVersion ?? null;
  const v3 = lobby?.seats[3]?.appearance.faceVersion ?? null;

  useEffect(() => {
    const versions: readonly (number | null)[] = [v0, v1, v2, v3];
    const controller = new AbortController();

    if (!credentials || !canRead) {
      let revoked = false;
      for (const seat of [0, 1, 2, 3] as const) {
        const entry = cacheRef.current[seat];
        if (entry) {
          URL.revokeObjectURL(entry.url);
          delete cacheRef.current[seat];
          revoked = true;
        }
      }
      if (revoked || Object.keys(cacheRef.current).length === 0) {
        setUrls((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      }
      return () => controller.abort();
    }

    const syncUrls = () => {
      const next: Partial<Record<Seat, string | null>> = {};
      for (const seat of [0, 1, 2, 3] as const) {
        next[seat] = cacheRef.current[seat]?.url ?? null;
      }
      setUrls(next);
    };

    let changed = false;
    for (const seat of [0, 1, 2, 3] as const) {
      const ver = versions[seat];
      const existing = cacheRef.current[seat];
      const wantedKey =
        ver === null ? null : `${credentials.roomCode}:${seat}:${ver}`;
      if (existing && existing.key !== wantedKey) {
        URL.revokeObjectURL(existing.url);
        delete cacheRef.current[seat];
        changed = true;
      }
      if (wantedKey !== null && cacheRef.current[seat]?.key !== wantedKey) {
        void (async () => {
          try {
            const response = await fetch(
              `/api/rooms/${credentials.roomCode}/avatar/${seat}?v=${ver}`,
              {
                headers: { Authorization: `Bearer ${credentials.token}` },
                signal: controller.signal,
              },
            );
            if (!response.ok || controller.signal.aborted) return;
            const blob = await response.blob();
            if (controller.signal.aborted) return;
            const blobUrl = URL.createObjectURL(blob);
            const prev = cacheRef.current[seat];
            if (prev) URL.revokeObjectURL(prev.url);
            cacheRef.current[seat] = { key: wantedKey, url: blobUrl };
            syncUrls();
          } catch {
            // Ignore aborted or transient fetch errors; next lobby update retries.
          }
        })();
      }
    }
    if (changed) syncUrls();

    return () => {
      controller.abort();
    };
  }, [credentials, canRead, v0, v1, v2, v3]);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      for (const seat of [0, 1, 2, 3] as const) {
        const entry = cache[seat];
        if (entry) {
          URL.revokeObjectURL(entry.url);
          delete cache[seat];
        }
      }
    };
  }, []);

  return urls;
}
