import { AnimatePresence, animate, motion } from "motion/react";
import type { CSSProperties } from "react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { getBoard, getTile, ruleEconomy } from "../../shared/board/index.js";
import type { PublicState, Seat } from "../../shared/engine/index.js";
import {
  economyRule,
  legalActions,
  netWorth,
} from "../../shared/engine/index.js";
import type {
  RoomConfig,
  RoomCredentials,
} from "../../shared/protocol/index.js";
import { BOARD_ZOOM, clampBoardZoom } from "../board-view.js";
import { director, useDirector } from "../director/director.js";
import { isVietnamBoard, translate as t, useLocale } from "../i18n.js";
import type { useRoom } from "../net/room.js";
import type { PingState } from "../net/use-cloudflare-ping.js";
import type { PrisonMoment } from "../scene/BoardScene.js";
import { EMPTY_GLB_IDS } from "../scene/glb-registry.js";
import { updateSettings, useSettings } from "../settings/store.js";
import { speakGreeting } from "../sound.js";
import ActionButton from "./ActionButton.js";
import BoardFallback from "./BoardFallback.js";
import { fullMoney, money, playerStyle, tileName } from "./board-display.js";
import { boardPickActions, boardPickKey, isBoardPick } from "./board-pick.js";
import { botDifficultyName } from "./bot-display.js";
import { cardName } from "./card-names.js";
import { eventText } from "./GameJournal.js";
import Icon from "./Icon.js";
import Logo from "./Logo.js";
import { Weather, WorldNotice } from "./Market.js";
import { MatchClock, TurnTimer } from "./MatchClock.js";
import MatchResults from "./MatchResults.js";
import NetworkStatus from "./NetworkStatus.js";
import { PartyShow } from "./PartyShow.js";
import PauseMenu, { type SettingsTab } from "./PauseMenu.js";
import { PlayerStatuses } from "./PlayerStatuses.js";
import RandomnessPanel from "./RandomnessPanel.js";
import { ReactionPicker } from "./Reactions.js";
import ReconnectButton from "./ReconnectButton.js";
import { PlayerSpeech } from "./RoomChat.js";
import {
  deviceSeats,
  PlayerAvatar,
  ReturnToLobby,
  RoomLeaderPicker,
  RoomLock,
  WaitingNotice,
  WaitingRoom,
} from "./RoomPeople.js";
import SceneBoundary from "./SceneBoundary.js";
import SignatureMoment from "./SignatureMoment.js";
import { SkillMoment } from "./SkillMoment.js";
import { SkillSlot } from "./SkillSlot.js";
import SoundToggle from "./SoundToggle.js";
import StreamerToggle from "./StreamerToggle.js";
import TurnStrip from "./TurnStrip.js";
import { WantedPanel } from "./Wanted.js";
import { SpectatorControls, WatchBanner } from "./WatchBanner.js";

const BoardScene = lazy(() => import("../scene/BoardScene.js"));
const CardMoment = lazy(() => import("./CardMoment.js"));
const CityCard = lazy(() => import("./CityCard.js"));
const DecisionPanel = lazy(() => import("./DecisionPanel.js"));
const HeldCardHand = lazy(() => import("./HeldCardHand.js"));
const PrisonMomentOverlay = lazy(() =>
  import("./PrisonOverlay.js").then((m) => ({
    default: m.PrisonMomentOverlay,
  })),
);
const PrisonSpeech = lazy(() =>
  import("./PrisonOverlay.js").then((m) => ({ default: m.PrisonSpeech })),
);

function YourTurnChime({
  isOwnTurn,
  turnKey,
}: {
  isOwnTurn: boolean;
  turnKey: string;
}) {
  const lastKey = useRef("");
  useEffect(() => {
    if (!isOwnTurn || lastKey.current === turnKey) return;
    lastKey.current = turnKey;
    import("../audio/audio.js").then((m) => m.playTurnChime()).catch(() => {});
  }, [isOwnTurn, turnKey]);
  return null;
}

function RegionalGreeting() {
  const { reducedMotion } = useDirector();
  const [greeting, setGreeting] = useState<{ id: number; text: string } | null>(
    null,
  );
  const seq = useRef(0);
  useEffect(() => {
    let timer = 0;
    const unregister = director.registerPresenter({
      async animate(event, context) {
        if (event.type !== "PlayerMoved" || !isVietnamBoard()) return;
        const board = getBoard(context.next.config);
        const tile = getTile(event.position, context.next.config);
        if (!tile || tile.kind !== "city") return;
        const name = tileName(tile.index, context.next.config);
        const third = board.length / 3;
        const region: "north" | "central" | "south" =
          tile.index < third
            ? "north"
            : tile.index < third * 2
              ? "central"
              : "south";
        const localGreetings: Record<string, string> = {
          "Hà Nội": "Hà Nội chào bác nhé!",
          "Hải Phòng": "Hải Phòng không lòng vòng, mời vào!",
          "Hạ Long": "Hạ Long đón bạn ra khơi!",
          "Sa Pa": "Sa Pa sương mù chào bạn!",
          Huế: "Huế thương mời bạn ghé chơi!",
          "Đà Nẵng": "Đà Nẵng mến chào quý khách!",
          "Hội An": "Phố cổ Hội An chào bạn!",
          "Nha Trang": "Nha Trang biển xanh đón bạn!",
          "Đà Lạt": "Đà Lạt se lạnh chào bạn!",
          "Vũng Tàu": "Vũng Tàu gió biển chào nha!",
          "TP.HCM": "Sài Gòn mến chào nha!",
          "Cần Thơ": "Cần Thơ gạo trắng nước trong đón bạn!",
          "Phú Quốc": "Đảo ngọc Phú Quốc chào bạn!",
        };
        const text =
          localGreetings[name] ??
          (region === "north"
            ? `${name} xin chào bạn nhé!`
            : region === "central"
              ? `Thương mời bạn ghé ${name}!`
              : `Bà con ${name} mến chào nha!`);
        seq.current += 1;
        setGreeting({ id: seq.current, text });
        if (!context.reducedMotion) speakGreeting(text, region);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => setGreeting(null), 1700);
      },
      snap() {
        window.clearTimeout(timer);
        setGreeting(null);
      },
      cancel() {
        window.clearTimeout(timer);
        setGreeting(null);
      },
    });
    return () => {
      window.clearTimeout(timer);
      unregister();
    };
  }, []);
  if (!greeting) return null;
  return (
    <motion.div
      key={greeting.id}
      className="regional-greeting"
      initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22 }}
      aria-live="polite"
    >
      <span aria-hidden="true">🗣️</span>
      <span>{greeting.text}</span>
    </motion.div>
  );
}

function BoardAlertFlash() {
  const { reducedMotion } = useDirector();
  const [flash, setFlash] = useState<{
    id: number;
    kind: "big-rent" | "siren" | "bankrupt";
  } | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    let timer = 0;
    const unregister = director.registerPresenter({
      async animate(event, context) {
        if (context.reducedMotion) return;
        let kind: "big-rent" | "siren" | "bankrupt" | null = null;
        if (event.type === "RentPaid" && event.amount >= 250_000)
          kind = "big-rent";
        else if (
          event.type === "SentToIsland" &&
          event.reason === "triple-double"
        )
          kind = "siren";
        else if (event.type === "PlayerBankrupt") kind = "bankrupt";
        if (!kind) return;
        seq.current += 1;
        setFlash({ id: seq.current, kind });
        window.clearTimeout(timer);
        timer = window.setTimeout(() => setFlash(null), 950);
      },
      snap() {
        window.clearTimeout(timer);
        setFlash(null);
      },
      cancel() {
        window.clearTimeout(timer);
        setFlash(null);
      },
    });
    return () => {
      window.clearTimeout(timer);
      unregister();
    };
  }, []);
  if (!flash || reducedMotion) return null;
  return (
    <div
      key={flash.id}
      className="board-alert-flash"
      data-kind={flash.kind}
      aria-hidden="true"
    />
  );
}

function formatDelta(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount > 0 ? "+" : "-";
  if (abs >= 1_000_000) {
    const m = (abs / 1_000_000).toFixed(2).replace(/\.?0+$/, "");
    return `${sign}${m}M`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${abs}`;
}

function MoneyCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const [delta, setDelta] = useState<{ id: number; amount: number } | null>(
    null,
  );
  const previous = useRef(value);
  const seq = useRef(0);
  const { reducedMotion } = useDirector();
  useEffect(() => {
    const diff = value - previous.current;
    if (diff !== 0 && !reducedMotion) {
      seq.current += 1;
      setDelta({ id: seq.current, amount: diff });
    }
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
  useEffect(() => {
    if (!delta) return;
    const timer = window.setTimeout(() => setDelta(null), 1350);
    return () => window.clearTimeout(timer);
  }, [delta]);
  return (
    <span className="money-counter">
      {fullMoney(display)}
      {delta && (
        <span
          key={delta.id}
          className="cash-delta"
          data-sign={delta.amount > 0 ? "plus" : "minus"}
          aria-hidden="true"
        >
          {formatDelta(delta.amount)}
        </span>
      )}
    </span>
  );
}

type GameTool = "journal" | "proof" | "room" | null;

// THESIS: The PC board fills the screen; the interface occupies its unused corners.
// OWN-WORLD: sky blue, ivory toy controls, four colored pawn identities, physical buttons.
// STORY: watch the board, make the current choice, open a tool only when needed.
// FIRST VIEWPORT: four corner players, discreet top controls, one context action at the bottom.
// FORM: the user's pinned isometric board-game reference; the scene remains the main surface.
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
  copiedWatch,
  copyWatch,
  onLeave,
  onHelp,
  debug,
  cloudflarePing,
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
  copiedWatch: boolean;
  copyWatch: () => Promise<void>;
  onLeave: () => void;
  onHelp: () => void;
  debug: boolean;
  cloudflarePing: PingState;
}) {
  useLocale();
  const {
    boardZoom: zoom,
    boardViewLocked: viewLocked,
    graphics,
  } = useSettings();
  const lowGraphics = graphics === "low";
  const [boardZoomAvailable, setBoardZoomAvailable] = useState(false);
  const { serverState, busy, history, reducedMotion } = useDirector();
  const seatGlbIds = room.lobby
    ? (Object.fromEntries(
        room.lobby.seats.map((s) => [s.seat, s.glbId ?? null]),
      ) as Partial<Record<Seat, string | null>>)
    : EMPTY_GLB_IDS;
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
  const [cooling, setCooling] = useState(false);
  useEffect(() => {
    if (!cooling) return;
    const timer = setTimeout(
      () => setCooling(false),
      (game?.config.partyCooldown ?? 3) * 1000,
    );
    return () => clearTimeout(timer);
  }, [cooling, game?.config.partyCooldown]);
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
  const [prisonMoment, setPrisonMoment] = useState<PrisonMoment | null>(null);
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
              key={game.config.boardRule}
              state={game}
              glbIds={seatGlbIds}
              customGlbSeats={mySeats}
              ownSeats={mySeats}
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
              onPrisonMoment={setPrisonMoment}
            />
          </Suspense>
        </SceneBoundary>
        <BoardAlertFlash />
        <RegionalGreeting />
        {prisonMoment && (
          <Suspense fallback={null}>
            <PrisonMomentOverlay
              moment={prisonMoment}
              players={game.players}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        )}
        <YourTurnChime
          isOwnTurn={
            game.status === "active" &&
            own !== null &&
            decidingSeat === own &&
            game.pending?.kind === "roll"
          }
          turnKey={`${game.round}-${decidingSeat}-${game.doublesInTurn}`}
        />
      </div>

      {game.status === "active" && (
        <div className="phone-turn">
          {boardZoomAvailable && !viewLocked && (
            <button
              type="button"
              aria-label={t("Réduire", "Zoom out", "Thu nhỏ")}
              disabled={zoom <= BOARD_ZOOM.min}
              onClick={() =>
                updateSettings({ boardZoom: clampBoardZoom(zoom - 0.2) })
              }
            >
              -
            </button>
          )}
          <div>
            <small>
              {t("Manche", "Round", "Vòng")} {game.round} ·{" "}
              {t("Tour de", "Turn", "Lượt của")}
            </small>
            <strong>
              {game.players.find((p) => p.seat === decidingSeat)?.name}
            </strong>
          </div>
          {boardZoomAvailable && !viewLocked && (
            <button
              type="button"
              aria-label={t("Agrandir", "Zoom in", "Phóng to")}
              disabled={zoom >= BOARD_ZOOM.max}
              onClick={() =>
                updateSettings({ boardZoom: clampBoardZoom(zoom + 0.2) })
              }
            >
              +
            </button>
          )}
        </div>
      )}
      {game.status === "active" && (
        <TurnStrip game={game} own={sharedScreen ? null : own} />
      )}
      <Weather state={game} />
      <WorldNotice state={game} />
      <Suspense fallback={null}>
        <CardMoment obscured={pauseOpen} ownSeat={sharedScreen ? null : own} />
      </Suspense>
      <SignatureMoment />

      <SkillMoment />
      <WantedPanel
        state={game}
        seat={controlSeat}
        blocked={saleBlocked}
        act={(action) =>
          room.act(
            action,
            controlSeat !== null && controlSeat !== own
              ? controlSeat
              : undefined,
          )
        }
      />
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
              {room.connection === "offline" ? (
                <>
                  {t("Hors ligne", "Offline", "Ngoại tuyến")}
                  <ReconnectButton
                    leaving={room.leaving}
                    onReconnect={room.reconnect}
                  />
                </>
              ) : (
                t("Reconnexion…", "Reconnecting…", "Đang kết nối lại…")
              )}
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
        <SoundToggle compact />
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
            (line) => line.seat === player.seat && line.name === player.name,
          );
          const presence = room.lobby?.seats.find(
            (entry) => entry.seat === player.seat,
          );
          return (
            <motion.article
              key={player.seat}
              data-seat={player.seat}
              className={`player-card ${active ? "active" : ""} ${player.bankrupt ? "bankrupt" : ""}`}
              style={
                {
                  ...playerStyle(player.seat),
                } as CSSProperties
              }
              animate={{ opacity: player.bankrupt ? 0.7 : 1 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
            >
              {speech ? (
                <PlayerSpeech key={speech.id} line={speech} />
              ) : (
                player.onIsland &&
                game.status === "active" && (
                  <Suspense fallback={null}>
                    <PrisonSpeech seat={player.seat} round={game.round} />
                  </Suspense>
                )
              )}
              <div
                className={player.onIsland ? "avatar-prison-wrap" : undefined}
              >
                {own !== null &&
                game.config.partyThrows !== false &&
                game.status === "active" ? (
                  <ReactionPicker
                    self={own === player.seat}
                    look={player.character}
                    glbId={seatGlbIds?.[player.seat]}
                    allowCustom={mySeats.includes(player.seat)}
                    seat={player.seat}
                    name={player.name}
                    disabled={
                      cooling ||
                      room.chatLimited ||
                      room.connection !== "online"
                    }
                    send={(target, kind) => {
                      room.reactTo(target, kind);
                      setCooling(true);
                    }}
                  />
                ) : (
                  <PlayerAvatar
                    seat={player.seat}
                    look={player.character}
                    glbId={seatGlbIds?.[player.seat]}
                    allowCustom={mySeats.includes(player.seat)}
                  />
                )}
                {player.onIsland && (
                  <>
                    <span className="avatar-prison-bars" aria-hidden="true" />
                    <span className="prison-turns-badge">
                      {t(
                        `${Math.max(1, ruleEconomy(economyRule(game.config)).islandMaxFailedEscapes - player.islandTurns)} tours`,
                        `${Math.max(1, ruleEconomy(economyRule(game.config)).islandMaxFailedEscapes - player.islandTurns)} left`,
                        `Còn ${Math.max(1, ruleEconomy(economyRule(game.config)).islandMaxFailedEscapes - player.islandTurns)} lượt`,
                      )}
                    </span>
                  </>
                )}
              </div>
              <div className="player-card-body">
                <div className="player-name-row">
                  <strong title={player.name}>{player.name}</strong>
                  {player.heldCards.length > 0 && (
                    <Suspense fallback={null}>
                      <HeldCardHand
                        cards={player.heldCards}
                        config={game.config}
                        below={player.seat === 1 || player.seat === 2}
                      />
                    </Suspense>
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
                <PlayerStatuses state={game} player={player} />
              </div>
              {mySeats.includes(player.seat) && !player.bankrupt && (
                <SkillSlot state={game} player={player} />
              )}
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
              winnerGlbId={seatGlbIds?.[game.result.winner]}
              winnerAllowCustom={mySeats.includes(game.result.winner)}
            />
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
                {room.you?.spectator ? (
                  <WatchBanner
                    lobby={room.lobby}
                    name={room.you.spectator.name}
                  />
                ) : (
                  <WaitingNotice
                    lobby={room.lobby}
                    member={room.you?.member ?? null}
                  />
                )}
              </div>
            )}
            <Suspense fallback={null}>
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
            </Suspense>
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
              <RandomnessPanel
                value={room.randomness}
                mode={config.randomnessMode}
                onHelp={() => {
                  closeTools();
                  onHelp();
                }}
                expanded
              />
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
                <SpectatorControls
                  lobby={room.lobby}
                  leader={own !== null && own === room.lobby?.hostSeat}
                  disabled={room.leaving || room.connection !== "online"}
                  copied={copiedWatch}
                  onToggle={room.allowSpectators}
                  onCopy={() => void copyWatch()}
                />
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
            if (pauseSeat !== null) room.act({ type: "ResumeGame" }, pauseSeat);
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
      )}
      {debug && getBoard(game.config).length === 32 && (
        <div id="frame-monitor" className="frame-monitor">
          {t(
            "Scène au repos · rendu à la demande",
            "Scene idle · on-demand rendering",
            "Cảnh tĩnh · chỉ vẽ khi cần",
          )}
        </div>
      )}
      {game.status === "active" &&
        game.worldEvent &&
        game.config.partyEffects !== false &&
        !reducedMotion &&
        (game.worldEvent.kind !== "flood" ||
          game.config.vietnamEvents !== false) && (
          <PartyShow key={game.round} game={game} event={game.worldEvent} />
        )}
    </>
  );
}
