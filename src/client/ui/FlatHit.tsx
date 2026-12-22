import { impacts } from "../party.js";
import { usePartyHits } from "../usePartyHits.js";
export function FlatHit({ seat }: { seat: number }) {
  const hits = usePartyHits(seat);
  return (
    <>
      {hits.slice(-3).map((hit, i) => (
        <em
          aria-hidden="true"
          className="flat-hit"
          data-kind={hit.kind}
          key={hit.at}
          style={{
            left: 7 + (i - (Math.min(3, hits.length) - 1) / 2) * 17,
            animation: hit.reduced ? "none" : undefined,
          }}
        >
          {impacts[hit.kind][0]}
        </em>
      ))}
    </>
  );
}
