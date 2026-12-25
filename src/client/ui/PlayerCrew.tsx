import type { CSSProperties } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { playerStyle } from "./board-display.js";
import { Portrait, useCharacter } from "./Characters.js";
import "./PlayerCrew.css";

export type CrewMood = "calm" | "joy" | "sad" | "asleep";

const FIRST_SEATS: readonly Seat[] = [0, 1, 2, 3];

function CrewMember({ seat }: { seat: Seat }) {
  const character = useCharacter(seat);
  return <Portrait seat={seat} {...character} />;
}

/** The figurines peeking over the edge of the piece they stand behind. */
export default function PlayerCrew({
  seats = FIRST_SEATS,
  mood = () => "calm",
}: {
  seats?: readonly Seat[];
  mood?: (seat: Seat) => CrewMood;
}) {
  return (
    <div className="player-crew" aria-hidden="true">
      {seats.map((seat, place) => (
        <span
          key={seat}
          data-mood={mood(seat)}
          style={{ ...playerStyle(seat), "--place": place } as CSSProperties}
        >
          <CrewMember seat={seat} />
        </span>
      ))}
    </div>
  );
}
