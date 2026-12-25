const CHANNEL = "co-ty-phu.music.tab";

export type MusicTabGuard = {
  claim: () => void;
  dispose: () => void;
};

export function createMusicTabGuard(onYield: () => void): MusicTabGuard {
  if (typeof BroadcastChannel === "undefined") {
    return { claim: () => {}, dispose: () => {} };
  }
  const id = Math.random().toString(36).slice(2);
  let closed = false;
  const channel = new BroadcastChannel(CHANNEL);
  const onMessage = (event: MessageEvent) => {
    if (closed) return;
    const data = event.data as { type?: unknown; id?: unknown } | null;
    if (data?.type === "claim" && typeof data.id === "string" && data.id !== id)
      onYield();
  };
  channel.addEventListener("message", onMessage);
  return {
    claim: () => {
      if (!closed) channel.postMessage({ type: "claim", id });
    },
    dispose: () => {
      if (closed) return;
      closed = true;
      channel.removeEventListener("message", onMessage);
      channel.close();
    },
  };
}
