import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import {
  type GameEvent,
  getProperty,
  type PublicState,
  propertyRent,
  type Seat,
} from "../../shared/engine/index.js";
import { director, useDirector } from "../director/director.js";
import { isVietnamBoard, useLocale } from "../i18n.js";
import { money, tileName } from "./board-display.js";
import stadiumArt from "./cards/stadium-call.webp";
import PlayerAvatar from "./PlayerAvatar.js";
import "./MatchNews.css";

type News =
  | {
      readonly type: "seat";
      readonly seat: Seat;
      readonly look?: number;
      readonly before: string;
      readonly name: string;
    }
  | {
      readonly type: "championship";
      readonly seat: Seat | null;
      readonly name: string;
      readonly city: string;
      readonly multiplier: number;
      readonly rent: number;
      /** The same city organises one more edition. */
      readonly renewed: boolean;
    }
  | { readonly type: "championship-over" };

const NEWS_MS = 4_500;

function describe(
  event: GameEvent,
  previous: PublicState | null,
  next: PublicState,
): News | null {
  const playerOf = (state: PublicState | null, seat: Seat | null) =>
    state?.players.find((player) => player.seat === seat);
  const nameOf = (state: PublicState | null, seat: Seat | null) =>
    playerOf(state, seat)?.name ?? "";
  if (event.type === "PlayerControlChanged")
    return event.control === "human"
      ? {
          type: "seat",
          seat: event.seat,
          look: playerOf(next, event.seat)?.character,
          before: nameOf(previous, event.seat),
          name: nameOf(next, event.seat),
        }
      : null;
  if (event.type !== "ChampionshipChanged") return null;
  if (!event.host) return { type: "championship-over" };
  const seat = getProperty(next, event.host.tile)?.owner ?? null;
  return {
    type: "championship",
    seat,
    name: nameOf(next, seat),
    city: tileName(event.host.tile, next.config),
    multiplier: event.host.multiplier,
    rent: propertyRent(next, event.host.tile),
    renewed: previous?.championshipHost?.tile === event.host.tile,
  };
}

/**
 * Short news for the whole table, over the board: a friend takes a bot's
 * place, or the championship starts, moves or grows. It never holds the game
 * back, the next event simply plays under it.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function MatchNews({
  own,
  seatGlbIds,
  mySeats,
}: {
  own: Seat | null;
  seatGlbIds?: Partial<Record<Seat, string | null>>;
  mySeats: readonly Seat[];
}) {
  const { t } = useLocale();
  const { reducedMotion } = useDirector();
  const [shown, setShown] = useState<{ key: number; news: News } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let key = 0;
    const clear = () => {
      clearTimeout(timer);
      setShown(null);
    };
    const unregister = director.registerPresenter({
      async animate(event, { previous, next }) {
        const news = describe(event, previous, next);
        if (!news) return;
        clearTimeout(timer);
        setShown({ key: ++key, news });
        timer = setTimeout(clear, NEWS_MS);
      },
      cancel: () => {},
      snap: () => {},
    });
    return () => {
      clear();
      unregister();
    };
  }, []);
  const news = shown?.news;
  const vn = isVietnamBoard();
  return (
    <div role="status">
      <AnimatePresence mode="wait">
        {news && (
          <motion.div
            key={shown.key}
            className="match-news"
            data-news={news.type}
            initial={
              reducedMotion ? false : { opacity: 0, y: -16, scale: 0.94 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.25 }}
          >
            {news.type === "seat" ? (
              <>
                <PlayerAvatar
                  seat={news.seat}
                  look={news.look}
                  glbId={seatGlbIds?.[news.seat]}
                  allowCustom={mySeats.includes(news.seat)}
                />
                <p>
                  {news.seat === own
                    ? t(
                        `Vous jouez à la place de ${news.before}.`,
                        `You now play in ${news.before}’s seat.`,
                        `Bạn đang chơi thay cho ${news.before}.`,
                      )
                    : t(
                        `${news.name} remplace ${news.before}.`,
                        `${news.name} replaces ${news.before}.`,
                        `${news.name} đã vào thay ${news.before}.`,
                      )}
                </p>
              </>
            ) : (
              <>
                <span className="match-news-cup">
                  <img src={stadiumArt} alt="" draggable={false} />
                </span>
                {news.type === "championship" ? (
                  <>
                    <p>
                      {news.renewed
                        ? t(
                            `Le championnat continue à ${news.city}`,
                            `The championship stays in ${news.city}`,
                            vn
                              ? `Concert tiếp tục tại ${news.city}`
                              : `Giải đấu tiếp tục tại ${news.city}`,
                          )
                        : t(
                            `Le championnat est à ${news.city}`,
                            `The championship is in ${news.city}`,
                            vn
                              ? `Concert đang diễn ra tại ${news.city}`
                              : `Giải đấu đang diễn ra tại ${news.city}`,
                          )}
                      {news.name && (
                        <small>
                          {t(
                            `Loyer chez ${news.name} : ${money(news.rent)}`,
                            `Rent at ${news.name}’s: ${money(news.rent)}`,
                            `Tiền thuê của ${news.name}: ${money(news.rent)}`,
                          )}
                        </small>
                      )}
                    </p>
                    <strong>{`×${news.multiplier}`}</strong>
                  </>
                ) : (
                  <p>
                    {t(
                      "Le championnat n’a plus de ville.",
                      "The championship has no host any more.",
                      vn
                        ? "Chưa có thành phố tổ chức Concert."
                        : "Chưa có thành phố đăng cai Giải đấu.",
                    )}
                  </p>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
