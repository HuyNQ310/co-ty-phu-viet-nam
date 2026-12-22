import { useEffect, useState } from "react";
import { type PartyImpact, partyDuration } from "./party.js";
import { useRecent } from "./ui/useRecent.js";

type Hit = PartyImpact & { received: number };
export function usePartyHits(seat: number) {
  const [hits, setHits] = useState<Hit[]>([]);
  useEffect(() => {
    function receive(event: Event) {
      const d = (event as CustomEvent<PartyImpact & { seat: number }>).detail;
      if (d.seat !== seat) return;
      const at = performance.now(),
        now = Date.now();
      setHits((old) => {
        const rest = old.filter(
          (h) => h.kind !== (d.kind ?? "shield") && h.received > now,
        );
        return d.kind
          ? [
              ...rest,
              {
                kind: d.kind,
                reduced: d.reduced,
                at,
                received: now + partyDuration(d.kind),
              },
            ]
          : rest;
      });
    }
    window.addEventListener("party-hit", receive);
    return () => window.removeEventListener("party-hit", receive);
  }, [seat]);
  return useRecent(hits, 0);
}
