import { useEffect, useState } from "react";
import type { Seat } from "../../shared/engine/index.js";
import type { LobbyState } from "../../shared/protocol/index.js";
import { useLocale } from "../i18n.js";
import Icon from "./Icon.js";
import PlayerAvatar from "./PlayerAvatar.js";
import "./AbsentPlayers.css";

const LEADER_NEWS_MS = 6_000;

/** Tells everyone who leads the room when the role changes during a match.
 *  Adapted from Polytour (Apache-2.0); see NOTICE. */
export function LeaderNews({
  lobby,
  own,
  mySeats,
}: {
  lobby: LobbyState | null;
  own: Seat | null;
  mySeats: readonly Seat[];
}) {
  const { t } = useLocale();
  const leader = lobby?.hostSeat;
  const [known, setKnown] = useState(leader);
  const [shown, setShown] = useState(false);
  if (leader !== known) {
    setKnown(leader);
    setShown(known !== undefined && leader !== undefined);
  }
  useEffect(() => {
    if (!shown || leader === undefined) return;
    const timer = setTimeout(() => setShown(false), LEADER_NEWS_MS);
    return () => clearTimeout(timer);
  }, [shown, leader]);
  const seatInfo = lobby?.seats.find((entry) => entry.seat === leader);
  return (
    <div role="status">
      {shown && leader !== undefined && (
        <div className="match-news" data-news="leader">
          <PlayerAvatar
            seat={leader}
            look={seatInfo?.character}
            glbId={seatInfo?.glbId ?? null}
            allowCustom={mySeats.includes(leader)}
          />
          <p>
            {leader === own
              ? t(
                  "Vous menez maintenant la salle.",
                  "You now lead the room.",
                  "Bạn hiện là chủ phòng.",
                )
              : t(
                  `${seatInfo?.name ?? "-"} mène maintenant la salle.`,
                  `${seatInfo?.name ?? "-"} now leads the room.`,
                  `${seatInfo?.name ?? "-"} hiện là chủ phòng.`,
                )}
          </p>
          <Icon name="crown" size={28} />
        </div>
      )}
    </div>
  );
}
