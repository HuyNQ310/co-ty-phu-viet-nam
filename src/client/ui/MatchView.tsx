import { AnimatePresence, animate, motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ruleEconomy } from "../../shared/board/index.js";
import type { SeatAppearance } from "../../shared/character.js";
import type {
  GameConfig,
  GameEvent,
  PlayerState,
  PublicState,
  Seat,
} from "../../shared/engine/index.js";
import {
  decisionWindow,
  economyRule,
  getProperty,
  islandTurnsRemaining,
  legalActions,
  netWorth,
} from "../../shared/engine/index.js";
import type {
  ChatLine,
  RoomConfig,
  RoomCredentials,
} from "../../shared/protocol/index.js";
import { useDirector } from "../director/director.js";
import { isVietnamBoard, translate as t } from "../i18n.js";
import type { useRoom } from "../net/room.js";
import type { PingState } from "../net/use-cloudflare-ping.js";
import { updateSettings, useSettings } from "../settings/store.js";
import ActionButton from "./ActionButton.js";
import {
  fullMoney,
  levelName,
  money,
  PLAYER_COLORS,
  tileName,
} from "./board-display.js";
import { boardPickActions, boardPickKey, isBoardPick } from "./board-pick.js";
import { botDifficultyName } from "./bot-display.js";
import CardMoment from "./CardMoment.js";
import { cardName } from "./chance-display.js";
import DecisionPanel from "./DecisionPanel.js";
import HeldCardHand from "./HeldCardHand.js";
import Icon from "./Icon.js";
import { eventCopy, WorldNotice } from "./Market.js";
import PauseMenu, { type SettingsTab } from "./PauseMenu.js";
import { ReactionPicker } from "./Reactions.js";
import {
  deviceSeats,
  PlayerAvatar,
  ReturnToLobby,
  RoomLeaderPicker,
  RoomLock,
  WaitingNotice,
  WaitingRoom,
} from "./RoomPeople.js";
import {
  BoardFallback,
  Logo,
  NetworkStatus,
  SceneBoundary,
} from "./ShellBits.js";
import StreamerToggle from "./StreamerToggle.js";

const BoardScene = lazy(() => import("../scene/BoardScene.js"));
const CityCard = lazy(() => import("./CityCard.js"));
const MatchResults = lazy(() =>
  import("./MatchPanels.js").then((m) => ({ default: m.MatchResults })),
);
const RandomnessPanel = lazy(() =>
  import("./MatchPanels.js").then((m) => ({ default: m.RandomnessPanel })),
);

export function PlayerSpeech({
  line,
}: {
  line: ChatLine & { received: number };
}) {
  const [visible, setVisible] = useState(true);
  const speech = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const left =
      line.received + Math.max(8500, line.text.length * 95) - Date.now();
    if (left <= 0) {
      setVisible(false);
      return;
    }
    const fade = speech.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 250,
      delay: Math.max(0, left - 250),
      fill: "forwards",
    });
    const timer = setTimeout(() => setVisible(false), left);
    return () => {
      clearTimeout(timer);
      fade?.cancel();
    };
  }, [line]);
  return visible ? (
    <div
      ref={speech}
      className="player-speech"
      role="status"
      aria-label={line.name}
    >
      <bdi>{line.text}</bdi>
    </div>
  ) : null;
}

function MoneyCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  const { reducedMotion } = useDirector();
  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      previous.current = value;
      return;
    }
    const controls = animate(previous.current, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate: (amount) => setDisplay(Math.round(amount)),
    });
    previous.current = value;
    return () => controls.stop();
  }, [value, reducedMotion]);
  return <>{fullMoney(display)}</>;
}

function eventText(event: GameEvent, state: PublicState): ReactNode | null {
  const name = (seat: PlayerState["seat"]) => (
    <strong
      className="journal-player"
      data-seat={seat}
      style={{ color: PLAYER_COLORS[seat] }}
    >
      {state.players.find((player) => player.seat === seat)?.name ??
        t("Un joueur", "A player", "Một người chơi")}
    </strong>
  );
  /** Card effects name the hit city's owner, so everyone sees who was affected. */
  const owner = (tile: number) => {
    const seat = getProperty(state, tile)?.owner;
    return seat == null ? t("la banque", "the bank", "ngân hàng") : name(seat);
  };
  const entry = (
    icon: Parameters<typeof Icon>[0]["name"],
    content: ReactNode,
  ) => (
    <>
      <Icon name={icon} size={16} />
      <span className="journal-event-text">{content}</span>
    </>
  );
  switch (event.type) {
    case "DiceRolled":
      return entry(
        "dice",
        <>
          {name(event.seat)}{" "}
          {t(
            `lance ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Double !" : ""}`,
            `rolls ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Doubles!" : ""}`,
            `gieo ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Doubles!" : ""}`,
          )}
        </>,
      );
    case "WorldEventChanged":
      return event.event
        ? entry("bank", eventCopy(event.event, state).join(" · "))
        : null;
    case "PropertyBought":
      if (event.auction)
        return entry(
          "buy",
          <>
            {name(event.seat)}{" "}
            {t("remporte", "won the auction for", "thắng đấu giá")}{" "}
            {tileName(event.tile, state.config)} · {money(event.amount)}
          </>,
        );
      return entry(
        "buy",
        <>
          {name(event.seat)}{" "}
          {t(
            `achète ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `buys ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `mua ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
          )}
        </>,
      );
    case "PropertyUpgraded":
      return entry(
        "build",
        <>
          {name(event.seat)}{" "}
          {t(
            `construit à ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
            `builds in ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
            `xây tại ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
          )}
        </>,
      );
    case "BoughtOut":
      return entry(
        "buy",
        <>
          {name(event.seat)}{" "}
          {t(
            `rachète ${tileName(event.tile, state.config)} à`,
            `buys out ${tileName(event.tile, state.config)} from`,
            `mua lại ${tileName(event.tile, state.config)} từ`,
          )}{" "}
          {name(event.previousOwner)} · {money(event.amount)}
        </>,
      );
    case "PropertySold":
      return entry(
        "sell",
        <>
          {name(event.seat)}{" "}
          {t(
            `vend ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `sells ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `bán ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
          )}
        </>,
      );
    case "RentPaid":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `paie ${money(event.amount)} à`,
            `pays ${money(event.amount)} to`,
            `trả ${money(event.amount)} cho`,
          )}{" "}
          {name(event.owner)}
        </>,
      );
    case "SalaryPaid":
      return entry(
        "bank",
        <>
          {name(event.seat)}{" "}
          {t(
            `reçoit ${money(event.amount)} au départ`,
            `receives ${money(event.amount)} at Start`,
            `nhận ${money(event.amount)} ở ô Xuất phát`,
          )}
        </>,
      );
    case "CardDrawn":
      return entry(
        "journal",
        <>
          {name(event.seat)}{" "}
          {t(
            `tire « ${cardName(event.card)} »`,
            `draws “${cardName(event.card)}”`,
            `rút “${cardName(event.card)}”`,
          )}
          {event.roll !== undefined &&
            t(
              ` · dé ${event.roll}`,
              ` · die ${event.roll}`,
              ` · xúc xắc ${event.roll}`,
            )}
        </>,
      );
    case "PropertyDowngraded":
      return entry(
        "build",
        <>
          {tileName(event.tile, state.config)} ({owner(event.tile)}){" "}
          {t("perd un bâtiment", "loses a building", "mất một công trình")}
        </>,
      );
    case "PowerCut":
      return entry(
        "build",
        <>
          {name(event.seat)}{" "}
          {t(
            `coupe le courant à ${tileName(event.tile, state.config)}`,
            `cuts the power in ${tileName(event.tile, state.config)}`,
            `cắt điện tại ${tileName(event.tile, state.config)}`,
          )}{" "}
          ({owner(event.tile)})
        </>,
      );
    case "ShieldRaised":
      return entry(
        "shield",
        <>
          {name(event.seat)}{" "}
          {t(
            `protège ${tileName(event.tile, state.config)}`,
            `shields ${tileName(event.tile, state.config)}`,
            `bảo vệ ${tileName(event.tile, state.config)}`,
          )}
        </>,
      );
    case "ShieldBroken":
      return entry(
        "shield",
        <>
          {t(
            `Le bouclier de ${tileName(event.tile, state.config)}`,
            `The shield on ${tileName(event.tile, state.config)}`,
            `Lá chắn tại ${tileName(event.tile, state.config)}`,
          )}{" "}
          ({owner(event.tile)}){" "}
          {t("bloque l’attaque de", "blocks the attack from", "chặn đòn của")}{" "}
          {name(event.seat)}
        </>,
      );
    case "PropertyGiven":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `offre ${tileName(event.tile, state.config)} à`,
            `gives ${tileName(event.tile, state.config)} to`,
            `tặng ${tileName(event.tile, state.config)} cho`,
          )}{" "}
          {name(event.to)}
        </>,
      );
    case "PropertiesSwapped":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `échange ${tileName(event.tile, state.config)} contre ${tileName(event.otherTile, state.config)} avec`,
            `swaps ${tileName(event.tile, state.config)} for ${tileName(event.otherTile, state.config)} with`,
            `đổi ${tileName(event.tile, state.config)} lấy ${tileName(event.otherTile, state.config)} với`,
          )}{" "}
          {name(event.otherSeat)}
        </>,
      );
    case "CardUsed":
      return entry(
        "journal",
        <>
          {name(event.seat)}{" "}
          {t(
            `joue « ${cardName(event.card)} »`,
            `plays “${cardName(event.card)}”`,
            `dùng “${cardName(event.card)}”`,
          )}
        </>,
      );
    case "PlayerBankrupt":
      return entry(
        "bank",
        <>
          {name(event.seat)} {t("fait faillite", "goes bankrupt", "phá sản")}
        </>,
      );
    case "SentToIsland":
      return entry(
        "pin",
        <>
          {name(event.seat)}{" "}
          {t(
            "séjourne sur l’île",
            "arrives on the island",
            isVietnamBoard() ? "vào Nhà tù Hỏa Lò" : "đến đảo",
          )}
        </>,
      );
    case "LeftIsland":
      return entry(
        "exit",
        <>
          {name(event.seat)}{" "}
          {t(
            "quitte l’île",
            "leaves the island",
            isVietnamBoard() ? "ra tù" : "rời đảo",
          )}
        </>,
      );
    case "ChampionshipChanged":
      return event.host
        ? entry(
            "crown",
            t(
              `Championnat à ${tileName(event.host.tile, state.config)} · loyers ×${event.host.multiplier}`,
              `Championship in ${tileName(event.host.tile, state.config)} · rent ×${event.host.multiplier}`,
              isVietnamBoard()
                ? `Concert tại ${tileName(event.host.tile, state.config)} · tiền thuê ×${event.host.multiplier}`
                : `Giải đấu tại ${tileName(event.host.tile, state.config)} · tiền thuê ×${event.host.multiplier}`,
            ),
          )
        : null;
    case "MoneyTransferred":
      return entry(
        event.from === null || event.to === null ? "bank" : "people",
        <>
          {event.from === null
            ? t("La banque", "The bank", "Ngân hàng")
            : name(event.from)}{" "}
          {t(
            `verse ${money(event.amount)} à`,
            `pays ${money(event.amount)} to`,
            `trả ${money(event.amount)} cho`,
          )}{" "}
          {event.to === null
            ? t("la banque", "the bank", "ngân hàng")
            : name(event.to)}
        </>,
      );
    case "GameOver":
      return entry(
        "trophy",
        <>
          {name(event.winner)}{" "}
          {t("remporte la partie", "wins the game", "đã thắng ván này")}
        </>,
      );
    default:
      return null;
  }
}

function MatchClock({
  deadline,
  finished,
  pausedAt,
}: {
  deadline: number | null;
  finished: boolean;
  pausedAt: number | null;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (finished || deadline === null || pausedAt !== null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline, finished, pausedAt]);
  if (deadline === null) return null;
  const seconds = finished
    ? 0
    : Math.max(0, Math.ceil((deadline - (pausedAt ?? now)) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const text = `${hours ? `${hours}:` : ""}${hours ? String(minutes).padStart(2, "0") : minutes}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <time
      className="match-clock"
      dateTime={`PT${seconds}S`}
      title={t(
        "Temps de partie restant",
        "Time remaining",
        "Thời gian còn lại",
      )}
    >
      {text}
    </time>
  );
}

// The deciding player's remaining time, as a bar under their name. The engine's
// deadline also holds the animations that open the decision, so the bar waits
// at full until the player's own window starts, then drains in real time.
// CSS runs the drain: no per-second re-render, and it stays smooth.
function TurnTimer({
  pending,
  config,
  pausedAt,
}: {
  pending: PublicState["pending"];
  config: GameConfig;
  pausedAt: number | null;
}) {
  const startedAt = useRef(pausedAt ?? Date.now());
  if (!pending) return <div className="player-timer" aria-hidden="true" />;
  const windowMs = decisionWindow(config, pending.kind);
  const delay = pending.deadline - windowMs - startedAt.current;
  return (
    <div className="player-timer" aria-hidden="true">
      <span
        className="player-timer-fill"
        style={
          {
            "--timer-window": `${windowMs}ms`,
            "--timer-delay": `${delay}ms`,
            animationPlayState: pausedAt !== null ? "paused" : "running",
          } as CSSProperties
        }
      />
    </div>
  );
}

type GameTool = "journal" | "proof" | "room" | null;

export default function MatchView({
  game,
  credentials,
  room,
  config,
  selected,
  onSelect,
  viewResetKey,
  onViewReset,
  streamer,
  onStreamerChange,
  copied,
  copyRoom,
  onLeave,
  onHelp,
  debug,
  cloudflarePing,
  appearances,
  faceUrls,
}: {
  game: PublicState;
  credentials: RoomCredentials;
  room: ReturnType<typeof useRoom>;
  config: RoomConfig;
  selected: number | null;
  onSelect: (tile: number) => void;
  /** Bumped to put the board back to its default framing. */
  viewResetKey: number;
  onViewReset: () => void;
  streamer: boolean;
  onStreamerChange: (enabled: boolean) => void;
  copied: boolean;
  copyRoom: () => Promise<void>;
  onLeave: () => void;
  onHelp: () => void;
  debug: boolean;
  cloudflarePing: PingState;
  appearances?: Partial<Record<Seat, SeatAppearance>>;
  faceUrls?: Partial<Record<Seat, string | null>>;
}) {
  const {
    boardZoom: zoom,
    boardViewLocked: viewLocked,
    graphics,
  } = useSettings();
  const lowGraphics = graphics === "low";
  const [boardZoomAvailable, setBoardZoomAvailable] = useState(false);
  const { serverState, busy, history, reducedMotion } = useDirector();
  const [pauseOpen, setPauseOpen] = useState(game.pause?.kind === "paused");
  const [pauseSettingsTab, setPauseSettingsTab] = useState<SettingsTab>();
  const soloMenuPause = useRef(game.pause?.kind === "paused");
  // Panels opened only to be read leave a solo game running.
  const menuShouldPause = useRef(true);
  const [menuPauses, setMenuPauses] = useState(true);
  const soloObservedPause = useRef(game.pause?.kind === "paused");
  const [tool, setTool] = useState<GameTool>(null);
  const [rollAnchor, setRollAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [saleSelection, setSaleSelection] = useState<{
    gameId: string;
    pending: PublicState["pending"];
    tile: number;
  } | null>(null);
  const overlayTrigger = useRef<HTMLButtonElement | null>(null);
  const toolRef = useRef<HTMLElement | null>(null);
  const decidingSeat = game.pending?.seat ?? game.activeSeat;
  const authoritative = serverState ?? game;
  // This screen plays its own seat and any local players sharing it. Whoever
  // of them decides now is the seat it acts for; someone waiting acts for none.
  const own = room.you?.seat ?? null;
  const mySeats = deviceSeats(room.lobby, own);
  const humans = authoritative.players.filter(
    (player) => player.control === "human" && !player.bankrupt,
  );
  const pauseSeats = humans.filter((player) => mySeats.includes(player.seat));
  const pauseSeat = pauseSeats[0]?.seat ?? null;
  const solo = humans.length === 1;
  const pausedAt =
    authoritative.pause?.kind === "paused"
      ? authoritative.pause.startedAt
      : null;
  const pauseBlocked =
    room.pending ||
    room.leaving ||
    room.connection !== "online" ||
    (room.randomness !== null && room.randomness.status !== "resolved");
  const pauseAnnouncement = authoritative.pause
    ? `${authoritative.pause.kind}:${authoritative.pause.kind === "vote" ? authoritative.pause.deadline : authoritative.pause.startedAt}`
    : null;
  useEffect(() => {
    if (pauseAnnouncement && !solo) {
      setTool(null);
      setInspectorOpen(false);
      setPauseSettingsTab(undefined);
      setPauseOpen(true);
    }
  }, [pauseAnnouncement, solo]);
  // Only this tab's menu lifecycle can automatically resume its solo pause.
  // Another tab may keep its menu closed without undoing the shared pause.
  useEffect(() => {
    if (
      !solo ||
      pauseSeat === null ||
      pauseBlocked ||
      authoritative.status !== "active"
    )
      return;
    if (authoritative.pause?.kind === "paused") {
      if (!soloMenuPause.current) return;
      soloObservedPause.current = true;
      if (!pauseOpen) {
        soloMenuPause.current = false;
        room.act({ type: "ResumeGame" }, pauseSeat);
      }
    } else if (soloObservedPause.current && !authoritative.pause) {
      soloObservedPause.current = false;
      soloMenuPause.current = false;
      setPauseOpen(false);
    } else if (
      pauseOpen &&
      menuShouldPause.current &&
      !authoritative.pause &&
      authoritative.pending &&
      authoritative.pending.deadline > Date.now()
    ) {
      soloMenuPause.current = true;
      room.act({ type: "RequestPause" }, pauseSeat);
    }
  }, [solo, pauseSeat, pauseBlocked, pauseOpen, authoritative, room.act]);
  const openPauseMenu = (
    settingsTab?: SettingsTab,
    pauseGame = true,
    trigger?: HTMLButtonElement,
  ) => {
    overlayTrigger.current = trigger ?? null;
    menuShouldPause.current = pauseGame;
    setMenuPauses(pauseGame);
    soloMenuPause.current = solo && pauseGame;
    setPauseSettingsTab(settingsTab);
    setTool(null);
    setInspectorOpen(false);
    setPauseOpen(true);
  };
  const authoritativeSeat =
    authoritative.pending?.seat ?? authoritative.activeSeat;
  const controlSeat = mySeats.includes(authoritativeSeat)
    ? authoritativeSeat
    : own;
  const sharedScreen = mySeats.length > 1;
  const leader = own !== null && own === room.lobby?.hostSeat;
  const leaderName = room.lobby?.seats.find(
    (entry) => entry.seat === room.lobby?.hostSeat,
  )?.name;
  const askingToJoin = leader
    ? (room.lobby?.waiting.filter((member) => !member.approved).length ?? 0)
    : 0;
  const ownPlayer = game.players.find((player) => player.seat === controlSeat);
  const salePending =
    controlSeat !== null &&
    authoritative.status === "active" &&
    authoritative.pending?.kind === "sell" &&
    authoritative.pending.seat === controlSeat &&
    !authoritative.players.find((player) => player.seat === controlSeat)
      ?.bankrupt
      ? authoritative.pending
      : null;
  const saleTargets = salePending
    ? legalActions(authoritative, salePending.seat).flatMap((action) =>
        action.type === "Sell" ? [action.tile] : [],
      )
    : [];
  const saleBlocked =
    pausedAt !== null ||
    busy ||
    room.pending ||
    room.leaving ||
    room.connection !== "online" ||
    (room.randomness !== null && room.randomness.status !== "resolved");
  // A new decision or recovered snapshot requires a fresh, deliberate choice.
  const saleSelected =
    salePending &&
    !busy &&
    room.connection === "online" &&
    saleSelection?.gameId === authoritative.gameId &&
    saleSelection.pending === salePending &&
    saleTargets.includes(saleSelection.tile)
      ? saleSelection.tile
      : null;
  const decisionSelected = salePending ? saleSelected : selected;
  // Travel, festival and card choices are answered by clicking the board.
  const decisionState = serverState ?? game;
  const picking =
    pausedAt === null &&
    !busy &&
    controlSeat !== null &&
    (room.randomness === null || room.randomness.status === "resolved") &&
    decisionState.status === "active" &&
    decisionState.pending?.seat === controlSeat &&
    !ownPlayer?.bankrupt &&
    isBoardPick(decisionState);
  const pickTargets = useMemo(
    () =>
      picking && controlSeat !== null
        ? boardPickActions(decisionState, controlSeat).map(
            (action) => action.tile,
          )
        : null,
    [picking, decisionState, controlSeat],
  );
  const pickKey = boardPickKey(decisionState);
  const [pick, setPick] = useState<{
    key: string;
    tile: number;
    pending: PublicState["pending"];
  } | null>(null);
  const picked =
    pickTargets &&
    room.connection === "online" &&
    pick?.key === pickKey &&
    pick.pending === decisionState.pending &&
    pickTargets.includes(pick.tile)
      ? pick.tile
      : null;
  const diceToolLabel =
    config.randomnessMode === "drand"
      ? t("Dés et preuve", "Dice and proof", "Xúc xắc và bằng chứng")
      : t("À propos des dés", "About the dice", "Về xúc xắc");
  const toolsTitle =
    tool === "journal"
      ? t("Carnet de voyage", "Game log", "Nhật ký ván chơi")
      : tool === "proof"
        ? diceToolLabel
        : t("Votre salle", "Your room", "Phòng của bạn");
  const journalEntries = history
    .map((event, index) => ({ content: eventText(event, game), key: index }))
    .filter((item) => item.content !== null)
    .slice(-40)
    .reverse();
  function showTool(
    next: Exclude<GameTool, null>,
    trigger?: HTMLButtonElement,
  ) {
    overlayTrigger.current = trigger ?? null;
    setTool((current) => (current === next ? null : next));
    setInspectorOpen(false);
  }
  function closeTools() {
    setTool(null);
    setInspectorOpen(false);
    overlayTrigger.current?.focus();
  }
  function inspectTile(tile: number) {
    if (salePending) {
      if (saleBlocked || !saleTargets.includes(tile)) return;
      setSaleSelection({
        gameId: authoritative.gameId,
        pending: salePending,
        tile,
      });
      setInspectorOpen(false);
      setTool(null);
      return;
    }
    overlayTrigger.current = null;
    onSelect(tile);
    setInspectorOpen(true);
    setTool(null);
  }
  function choosePick(tile: number) {
    if (!saleBlocked && pickTargets?.includes(tile))
      setPick({ key: pickKey, tile, pending: decisionState.pending });
  }
  function selectOnBoard(tile: number) {
    // While choosing, other spaces are inert so a misclick never opens a panel.
    if (pickTargets) choosePick(tile);
    else inspectTile(tile);
  }
  useEffect(() => {
    setSaleSelection((previous) =>
      previous &&
      (previous.gameId !== authoritative.gameId ||
        previous.pending !== salePending ||
        room.connection !== "online" ||
        busy)
        ? null
        : previous,
    );
  }, [authoritative.gameId, salePending, room.connection, busy]);
  useEffect(() => {
    setPick((previous) =>
      previous &&
      (previous.key !== pickKey ||
        previous.pending !== decisionState.pending ||
        room.connection !== "online" ||
        busy)
        ? null
        : previous,
    );
  }, [pickKey, decisionState.pending, room.connection, busy]);
  useEffect(() => {
    if (salePending || picking) {
      setInspectorOpen(false);
      setTool(null);
    }
  }, [salePending, picking]);
  useEffect(() => {
    if (!tool) return;
    const frame = requestAnimationFrame(() => {
      toolRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [tool]);
  useEffect(() => {
    const closeOverlays = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setTool(null);
        setInspectorOpen(false);
        overlayTrigger.current?.focus();
      }
    };
    window.addEventListener("keydown", closeOverlays);
    return () => {
      window.removeEventListener("keydown", closeOverlays);
    };
  }, []);
  return (
    <>
      <div className="board-stage">
        <SceneBoundary
          onError={() => setBoardZoomAvailable(false)}
          fallback={
            <BoardFallback
              state={game}
              onSelect={selectOnBoard}
              targets={pickTargets}
              picked={picked}
              saleTargets={salePending ? saleTargets : undefined}
              saleSelected={saleSelected}
              saleBlocked={saleBlocked}
            />
          }
        >
          <Suspense
            fallback={
              <div className="scene-loading">
                <span className="spinner" />
                {t(
                  "Votre plateau prend place…",
                  "Loading board…",
                  "Đang tải bàn cờ…",
                )}
              </div>
            }
          >
            <BoardScene
              state={game}
              selected={decisionSelected}
              onSelect={selectOnBoard}
              targets={pickTargets}
              picked={picked}
              pickKey={pickKey}
              pickSeat={controlSeat ?? undefined}
              zoom={zoom}
              onZoom={(next) => updateSettings({ boardZoom: next })}
              viewResetKey={viewResetKey}
              viewLocked={viewLocked}
              interactiveZoom
              onWebGlAvailableChange={setBoardZoomAvailable}
              lowGraphics={lowGraphics}
              onRollAnchor={setRollAnchor}
              saleSeat={salePending ? salePending.seat : undefined}
              saleBlocked={saleBlocked}
              appearances={appearances}
              faceUrls={faceUrls}
            />
          </Suspense>
        </SceneBoundary>
      </div>

      <WorldNotice state={game} />
      <CardMoment obscured={pauseOpen} ownSeat={sharedScreen ? null : own} />

      <header className="match-topbar">
        <Logo small />
        <div className="match-time">
          {game.config.timeLimitMinutes !== null &&
            game.config.roundLimit < 10_000 && (
              <span>
                {t(
                  `Manche ${game.round}/${game.config.roundLimit}`,
                  `Round ${game.round}/${game.config.roundLimit}`,
                  `Vòng ${game.round}/${game.config.roundLimit}`,
                )}
              </span>
            )}
          {game.config.timeLimitMinutes === null && (
            <span
              className="match-clock"
              role="img"
              aria-label={t(
                "Durée illimitée",
                "Unlimited duration",
                "Không giới hạn",
              )}
              title={t(
                "Durée illimitée",
                "Unlimited duration",
                "Không giới hạn",
              )}
            >
              ∞
            </span>
          )}
          <MatchClock
            deadline={authoritative.matchDeadline}
            finished={authoritative.status === "finished"}
            pausedAt={pausedAt}
          />
          {pausedAt !== null && (
            <button
              type="button"
              className="text-button"
              onClick={() => openPauseMenu()}
            >
              {t("Partie en pause", "Game paused", "Đã tạm dừng")}
            </button>
          )}
        </div>
        {/* Only a problem is worth reading: a healthy connection stays silent. */}
        <span
          className="match-connection"
          role="status"
          data-state={room.connection}
        >
          {room.connection !== "online" && (
            <>
              <span className="connection-dot" data-state={room.connection} />
              {room.connection === "offline"
                ? t("Hors ligne", "Offline", "Ngoại tuyến")
                : t("Reconnexion…", "Reconnecting…", "Đang kết nối lại…")}
            </>
          )}
        </span>
      </header>

      <nav
        className="game-tools"
        aria-label={t("Outils de la partie", "Game tools", "Công cụ")}
      >
        <StreamerToggle
          enabled={streamer}
          onChange={onStreamerChange}
          compact
        />
        <ActionButton
          type="button"
          className="game-tool-button"
          aria-label={t(
            "Recentrer le plateau",
            "Reset board view",
            "Đặt lại góc nhìn",
          )}
          data-help-title={t(
            "Recentrer le plateau",
            "Reset board view",
            "Đặt lại góc nhìn",
          )}
          data-help-message={t(
            "Revenir à la vue par défaut.",
            "Return to the default view.",
            "Trở về góc nhìn ban đầu.",
          )}
          data-help-pin="false"
          disabled={!boardZoomAvailable}
          disabledReason={t(
            "Le recentrage est disponible sur le plateau 3D.",
            "Reset view is available on the 3D board.",
            "Có thể đặt lại góc nhìn trên bàn cờ 3D.",
          )}
          onClick={onViewReset}
        >
          <Icon name="target" size={18} />
        </ActionButton>
        <button
          type="button"
          className="game-tool-button"
          aria-label={t("Carnet de voyage", "Game log", "Nhật ký ván chơi")}
          title={t("Carnet de voyage", "Game log", "Nhật ký ván chơi")}
          aria-expanded={tool === "journal"}
          aria-controls="game-tool-panel"
          onClick={(event) => showTool("journal", event.currentTarget)}
        >
          <Icon name="journal" size={18} />
        </button>
        <button
          type="button"
          className={`game-tool-button ${room.randomness?.proof?.verified ? "proof-verified" : ""}`}
          aria-label={diceToolLabel}
          title={diceToolLabel}
          aria-expanded={tool === "proof"}
          onClick={(event) => showTool("proof", event.currentTarget)}
        >
          <Icon
            name={config.randomnessMode === "drand" ? "shield" : "dice"}
            size={18}
          />
        </button>
        <button
          type="button"
          className="game-tool-button"
          aria-label={t("Règles de la partie", "Game rules", "Luật chơi")}
          title={t("Règles de la partie", "Game rules", "Luật chơi")}
          aria-haspopup="dialog"
          onClick={(event) =>
            openPauseMenu("rules", false, event.currentTarget)
          }
        >
          <Icon name="sliders" size={18} />
        </button>
        <button
          type="button"
          className="game-tool-button"
          aria-label={
            askingToJoin
              ? t(
                  `Inviter des joueurs · ${askingToJoin} demande${askingToJoin > 1 ? "s" : ""} d’entrée`,
                  `Invite players · ${askingToJoin} asking to join`,
                  `Mời người chơi · ${askingToJoin} người xin vào`,
                )
              : t("Inviter des joueurs", "Invite players", "Mời bạn bè")
          }
          title={t("Inviter des joueurs", "Invite players", "Mời bạn bè")}
          aria-expanded={tool === "room"}
          onClick={(event) => showTool("room", event.currentTarget)}
        >
          <Icon name="people" size={18} />
          {askingToJoin > 0 && (
            <span className="tool-badge" aria-hidden="true">
              {askingToJoin}
            </span>
          )}
        </button>
        <button
          type="button"
          className="game-tool-button"
          aria-label={t("Comment jouer", "How to play", "Cách chơi")}
          title={t("Comment jouer", "How to play", "Cách chơi")}
          onClick={onHelp}
        >
          <Icon name="book" size={18} />
        </button>
        <button
          type="button"
          className="game-tool-button"
          aria-label={t("Menu pause", "Pause menu", "Menu tạm dừng")}
          title={t("Menu pause", "Pause menu", "Menu tạm dừng")}
          aria-haspopup="dialog"
          aria-expanded={pauseOpen}
          onClick={() => openPauseMenu()}
        >
          <Icon name="pause" size={18} />
        </button>
      </nav>

      <section
        className="player-roster"
        aria-label={t("Joueurs de la partie", "Players", "Người chơi")}
      >
        {game.players.map((player) => {
          const active =
            decidingSeat === player.seat && game.status === "active";
          const speech = room.chat.findLast(
            (line) =>
              line.seat !== null &&
              line.seat === player.seat &&
              line.name === player.name,
          );
          const presence = room.lobby?.seats.find(
            (entry) => entry.seat === player.seat,
          );
          const prisonTurnsLeft = islandTurnsRemaining(game, player);
          const maxPrisonTurns = ruleEconomy(
            economyRule(game.config),
          ).islandMaxFailedEscapes;
          const prisonBoard = isVietnamBoard();
          return (
            <motion.article
              key={player.seat}
              data-seat={player.seat}
              className={`player-card ${active ? "active" : ""} ${player.bankrupt ? "bankrupt" : ""}`}
              style={
                {
                  "--player-color": PLAYER_COLORS[player.seat],
                } as CSSProperties
              }
              animate={{ opacity: player.bankrupt ? 0.7 : 1 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
            >
              {speech && <PlayerSpeech key={speech.id} line={speech} />}
              {own !== null &&
              own !== player.seat &&
              game.status === "active" ? (
                <ReactionPicker
                  seat={player.seat}
                  name={player.name}
                  appearance={appearances?.[player.seat]}
                  faceSrc={faceUrls?.[player.seat] ?? null}
                  disabled={room.chatLimited || room.connection !== "online"}
                  send={room.reactTo}
                />
              ) : (
                <PlayerAvatar
                  seat={player.seat}
                  appearance={appearances?.[player.seat]}
                  faceSrc={faceUrls?.[player.seat] ?? null}
                />
              )}
              <div className="player-card-body">
                <div className="player-name-row">
                  <strong title={player.name}>{player.name}</strong>
                  {player.heldCards.length > 0 && (
                    <HeldCardHand
                      cards={player.heldCards}
                      config={game.config}
                      below={player.seat === 1 || player.seat === 2}
                    />
                  )}
                  {(mySeats.includes(player.seat) ||
                    player.bankrupt ||
                    player.control === "bot" ||
                    !presence?.online) && (
                    <span>
                      {player.seat === own
                        ? t("Vous", "You", "Bạn")
                        : player.bankrupt
                          ? t("Faillite", "Bankrupt", "Phá sản")
                          : mySeats.includes(player.seat)
                            ? t("Ce PC", "This PC", "Máy này")
                            : player.control === "bot"
                              ? `Bot · ${botDifficultyName(player.botDifficulty ?? game.config.botDifficulty)}`
                              : t("Absent", "Away", "Vắng mặt")}
                    </span>
                  )}
                  {prisonTurnsLeft !== null && (
                    <span
                      className="player-prison-badge"
                      role="img"
                      title={t(
                        prisonBoard
                          ? `En prison : encore ${prisonTurnsLeft}/${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "tour" : "tours"}`
                          : `Sur l’île : encore ${prisonTurnsLeft}/${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "tour" : "tours"}`,
                        prisonBoard
                          ? `In prison: ${prisonTurnsLeft}/${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "turn" : "turns"} left`
                          : `On the island: ${prisonTurnsLeft}/${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "turn" : "turns"} left`,
                        prisonBoard
                          ? `Đang ở tù: còn ${prisonTurnsLeft}/${maxPrisonTurns} lượt`
                          : `Ngoài đảo: còn ${prisonTurnsLeft}/${maxPrisonTurns} lượt`,
                      )}
                      aria-label={t(
                        prisonBoard
                          ? `En prison : ${prisonTurnsLeft} sur ${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "tour restant" : "tours restants"}`
                          : `Sur l’île : ${prisonTurnsLeft} sur ${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "tour restant" : "tours restants"}`,
                        prisonBoard
                          ? `In prison: ${prisonTurnsLeft} of ${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "turn" : "turns"} left`
                          : `On the island: ${prisonTurnsLeft} of ${maxPrisonTurns} ${prisonTurnsLeft === 1 ? "turn" : "turns"} left`,
                        prisonBoard
                          ? `Còn ${prisonTurnsLeft}/${maxPrisonTurns} lượt ở tù`
                          : `Còn ${prisonTurnsLeft}/${maxPrisonTurns} lượt ngoài đảo`,
                      )}
                    >
                      {`🔒 ${prisonTurnsLeft}/${maxPrisonTurns}`}
                    </span>
                  )}
                </div>
                <TurnTimer
                  // A new decision restarts the bar, even for the same seat.
                  key={active ? game.pending?.deadline : "idle"}
                  pending={active ? game.pending : null}
                  config={game.config}
                  pausedAt={pausedAt}
                />
                <div
                  className="player-cash"
                  title={t(
                    `Fortune ${money(netWorth(game, player.seat))} · ${player.properties.length} propriété${player.properties.length > 1 ? "s" : ""}`,
                    `Net worth ${money(netWorth(game, player.seat))} · ${player.properties.length} ${player.properties.length === 1 ? "property" : "properties"}`,
                    `Tài sản ${money(netWorth(game, player.seat))} · ${player.properties.length} ${player.properties.length === 1 ? "property" : "properties"}`,
                  )}
                >
                  <span className="coin-symbol" aria-hidden="true">
                    ●
                  </span>
                  <MoneyCounter value={player.cash} />
                </div>
              </div>
              {player.heldCards.length > 0 && (
                <span
                  className="player-held-cards"
                  role="img"
                  title={player.heldCards.map(cardName).join(" · ")}
                  aria-label={t(
                    `${player.heldCards.length} carte${player.heldCards.length > 1 ? "s" : ""}`,
                    `${player.heldCards.length} card${player.heldCards.length === 1 ? "" : "s"}`,
                    `${player.heldCards.length} thẻ`,
                  )}
                >
                  ×{player.heldCards.length}
                </span>
              )}
            </motion.article>
          );
        })}
      </section>

      <AnimatePresence mode="wait">
        {game.status === "finished" && game.result && !busy ? (
          <motion.section
            key="finished"
            className="end-panel match-end-panel"
            aria-labelledby="winner-heading"
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.35 }}
          >
            <Suspense fallback={null}>
              <MatchResults
                players={game.players}
                result={game.result}
                leader={leader}
                leaderName={leaderName}
                disabled={room.connection !== "online"}
                onLobby={room.returnToLobby}
                onLeave={onLeave}
                onJournal={(button) => showTool("journal", button)}
                leaving={room.leaving}
                appearances={appearances}
                faceUrls={faceUrls}
              />
            </Suspense>
          </motion.section>
        ) : (
          <motion.div
            key="decision"
            className="contextual-action"
            style={
              rollAnchor
                ? ({
                    "--roll-x": `${rollAnchor.x}px`,
                    "--roll-y": `${rollAnchor.y}px`,
                  } as CSSProperties)
                : undefined
            }
            data-sale={Boolean(salePending && !busy)}
            initial={false}
            animate={{ opacity: 1 }}
          >
            {own === null && (
              <div className="spectator-note">
                <WaitingNotice
                  lobby={room.lobby}
                  member={room.you?.member ?? null}
                />
              </div>
            )}
            <DecisionPanel
              state={serverState ?? game}
              seat={controlSeat}
              playerName={
                sharedScreen && controlSeat !== null
                  ? authoritative.players.find(
                      (player) => player.seat === controlSeat,
                    )?.name
                  : undefined
              }
              act={(action, power) =>
                room.act(
                  action,
                  controlSeat !== null && controlSeat !== own
                    ? controlSeat
                    : undefined,
                  power,
                )
              }
              blocked={saleBlocked}
              randomness={room.randomness}
              obscured={pauseOpen || pausedAt !== null}
              selected={decisionSelected}
              onSelect={salePending ? inspectTile : onSelect}
              picked={picked}
              onPick={choosePick}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {inspectorOpen && (
        <Suspense fallback={null}>
          <CityCard
            state={game}
            seat={controlSeat}
            selected={selected}
            onClose={closeTools}
          />
        </Suspense>
      )}
      <AnimatePresence>
        {tool && (
          <motion.section
            id="game-tool-panel"
            ref={toolRef}
            key={tool}
            className={`tool-drawer${tool === "journal" ? " tool-drawer--journal" : ""}`}
            aria-labelledby="tool-title"
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            <div className="tool-drawer-head">
              <h2 id="tool-title">{toolsTitle}</h2>
              <button
                type="button"
                className="icon-button"
                aria-label={t(
                  "Fermer les outils",
                  "Close tools",
                  "Đóng công cụ",
                )}
                onClick={closeTools}
              >
                <Icon name="close" size={17} />
              </button>
            </div>
            {tool === "journal" && (
              <div className="journal">
                <p className="held-cards-note">
                  {ownPlayer?.heldCards.length
                    ? t(
                        `Vos cartes : ${ownPlayer.heldCards.map(cardName).join(" · ")}`,
                        `Your cards: ${ownPlayer.heldCards.map(cardName).join(" · ")}`,
                        `Thẻ của bạn · ${ownPlayer.heldCards.map(cardName).join(" · ")}`,
                      )
                    : t(
                        "Toutes les actions récentes de la partie.",
                        "Recent game actions.",
                        "Hoạt động gần đây.",
                      )}
                </p>
                <ol>
                  {journalEntries.map((item) => (
                    <li key={item.key}>{item.content}</li>
                  ))}
                </ol>
                {journalEntries.length === 0 && (
                  <p>
                    {t(
                      "Lancez les dés pour commencer.",
                      "Roll the dice to start.",
                      "Gieo xúc xắc để bắt đầu.",
                    )}
                  </p>
                )}
              </div>
            )}
            {tool === "proof" && (
              <Suspense fallback={null}>
                <RandomnessPanel
                  value={room.randomness}
                  mode={config.randomnessMode}
                  onHelp={() => {
                    closeTools();
                    onHelp();
                  }}
                  expanded
                />
              </Suspense>
            )}
            {tool === "room" && (
              <div className="room-tool">
                <span className="small-label">
                  {t("Code de votre salle", "Room code", "Mã phòng")}
                </span>
                <div className="room-tool-code">
                  <strong>
                    {streamer
                      ? t("Code masqué", "Code hidden", "Đã ẩn mã")
                      : credentials.roomCode}
                  </strong>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => void copyRoom()}
                  >
                    <Icon name={copied ? "check" : "copy"} size={16} />
                    {copied
                      ? t(
                          "Invitation copiée",
                          "Invite copied",
                          "Đã sao chép lời mời",
                        )
                      : t(
                          "Copier l’invitation",
                          "Copy invite",
                          "Sao chép lời mời",
                        )}
                  </button>
                </div>
                <WaitingRoom
                  lobby={room.lobby}
                  // The match knows the real bots: a seat a bot only covers
                  // for an absent person stays theirs.
                  bots={
                    authoritative.status === "active"
                      ? authoritative.players.filter(
                          (player) =>
                            player.control === "bot" && !player.bankrupt,
                        )
                      : []
                  }
                  leader={leader}
                  disabled={room.connection !== "online"}
                  onAdmit={room.admit}
                  onDeny={room.deny}
                  onReplaceBot={room.replaceBot}
                />
                {leader ? (
                  <div className="leader-tools">
                    <h3>
                      {t(
                        "Vous menez la salle",
                        "You lead this room",
                        "Bạn là chủ phòng",
                      )}
                    </h3>
                    <RoomLock
                      locked={room.lobby?.locked ?? false}
                      pending={room.pending}
                      disabled={room.connection !== "online"}
                      onChange={room.lock}
                    />
                    <ReturnToLobby
                      finished={game.status === "finished"}
                      disabled={room.connection !== "online"}
                      onConfirm={() => {
                        closeTools();
                        room.returnToLobby();
                      }}
                    />
                  </div>
                ) : (
                  <p className="leader-note">
                    <Icon name="crown" size={14} />
                    {t(
                      `Chef de salle : ${leaderName ?? "-"}`,
                      `Room leader: ${leaderName ?? "-"}`,
                      `Chủ phòng · ${leaderName ?? "-"}`,
                    )}
                  </p>
                )}
                {room.lobby && (
                  <RoomLeaderPicker
                    lobby={room.lobby}
                    leader={leader}
                    disabled={
                      room.pending ||
                      room.leaving ||
                      room.connection !== "online"
                    }
                    faceUrls={faceUrls}
                    onTransferHost={room.transferHost}
                  />
                )}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {debug && (
        <NetworkStatus
          className="match-network"
          ping={cloudflarePing}
          onClick={() => openPauseMenu("debug")}
        />
      )}
      {pauseOpen && (
        <Suspense fallback={null}>
          <PauseMenu
            initialSettingsTab={pauseSettingsTab}
            rules={{ config, disabled: true, onChange: () => {} }}
            willPause={menuPauses}
            returnFocus={overlayTrigger}
            game={authoritative}
            mySeats={mySeats}
            blocked={pauseBlocked}
            solo={solo}
            error={room.error}
            onRequestPause={() => {
              if (pauseSeat !== null)
                room.act({ type: "RequestPause" }, pauseSeat);
            }}
            onVote={(seat, accept) =>
              room.act({ type: "VotePause", accept }, seat)
            }
            onResume={() => {
              if (pauseSeat !== null)
                room.act({ type: "ResumeGame" }, pauseSeat);
              setPauseOpen(false);
            }}
            onClose={() => {
              setPauseOpen(false);
            }}
            onLeave={() => {
              setPauseOpen(false);
              onLeave();
            }}
            onViewReset={onViewReset}
            zoomAvailable={boardZoomAvailable}
            streamer={streamer}
            onStreamerChange={onStreamerChange}
            debugAvailable={debug}
            connection={room.connection}
            ping={cloudflarePing}
            roomDebug={room.roomDebug}
            ownSeat={own}
            onDebugActiveChange={room.setDebugActive}
            bank={{
              received: authoritative.bankReceived,
              paidOut: authoritative.bankPaidOut,
              balance: authoritative.bankReceived - authoritative.bankPaidOut,
            }}
          />
        </Suspense>
      )}
      {debug && (
        <div id="frame-monitor" className="frame-monitor">
          {t(
            "Scène au repos · rendu à la demande",
            "Scene idle · on-demand rendering",
            "Cảnh tĩnh · chỉ vẽ khi cần",
          )}
        </div>
      )}
    </>
  );
}
