import { AnimatePresence, motion } from "motion/react";
import type { CSSProperties } from "react";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ECONOMY, getBoard, getTile } from "../../shared/board/index.js";
import type { PublicState, Seat, WinKind } from "../../shared/engine/index.js";
import { getProperty, legalActions } from "../../shared/engine/index.js";
import type {
  RoomConfig,
  RoomCredentials,
} from "../../shared/protocol/index.js";
import { BOARD_ZOOM, clampBoardZoom } from "../board-view.js";
import { director, useDirector } from "../director/director.js";
import { isVietnamBoard, translate as t, useLocale } from "../i18n.js";
import type { useRoom } from "../net/room.js";
import type { PingState } from "../net/use-cloudflare-ping.js";
import { loadPauseMenu } from "../preload.js";
import type { PrisonMoment } from "../scene/BoardScene.js";
import { EMPTY_GLB_IDS } from "../scene/glb-registry.js";
import { updateSettings, useSettings } from "../settings/store.js";
import { speakGreeting } from "../sound.js";
import { LeaderNews } from "./AbsentPlayers.js";
import ActionButton from "./ActionButton.js";
import BoardFallback from "./BoardFallback.js";
import { ReplaceBots, replaceableBots } from "./BotTakeover.js";
import { tileName } from "./board-display.js";
import { boardPickActions, boardPickKey, isBoardPick } from "./board-pick.js";
import ChampionshipChip from "./Championship.js";
import { eventText } from "./game-log.js";
import Icon from "./Icon.js";
import { Weather, WorldNotice } from "./Market.js";
import MatchNews from "./MatchNews.js";
import MatchResults from "./MatchResults.js";
import type { MatchClockState } from "./match-clock.js";
import NetworkStatus from "./NetworkStatus.js";
import { PartyShow } from "./PartyShow.js";
import type { SettingsTab } from "./PauseMenu.js";
import { PauseMenuSlot } from "./PauseMenuLoading.js";
import PlayerHud from "./PlayerHud.js";
import RandomnessPanel from "./RandomnessPanel.js";
import {
  deviceSeats,
  ReturnToLobby,
  RoomLeaderPicker,
  RoomLock,
  WaitingNotice,
  WaitingRoom,
} from "./RoomPeople.js";
import SceneBoundary from "./SceneBoundary.js";
import Scoreboard from "./Scoreboard.js";
import SignatureMoment from "./SignatureMoment.js";
import { SkillMoment } from "./SkillMoment.js";
import SoundToggle from "./SoundToggle.js";
import StreamerToggle from "./StreamerToggle.js";
import { useMoneyMoves } from "./useMoneyMoves.js";
import { WantedPanel } from "./Wanted.js";
import { SpectatorControls, WatchBanner } from "./WatchBanner.js";
import "./MatchView.css";
import "./ToolDrawer.css";

// Listed here so that the initial lobby bundle never carries match artwork URLs.
export { MATCH_PICTURES } from "./match-pictures.js";

import CardMoment from "./CardMoment.js";

const BoardScene = lazy(() => import("../scene/BoardScene.js"));
const CityCard = lazy(() => import("./CityCard.js"));
const DecisionPanel = lazy(() => import("./DecisionPanel.js"));
const PrisonMomentOverlay = lazy(() =>
  import("./PrisonOverlay.js").then((m) => ({
    default: m.PrisonMomentOverlay,
  })),
);

function winningTileIndices(
  state: PublicState,
  winner: Seat,
  kind: WinKind,
): number[] {
  const board = getBoard(state.config);
  if (kind === "resort-monopoly") {
    return board
      .filter(
        (tile) =>
          tile.kind === "resort" &&
          getProperty(state, tile.index)?.owner === winner,
      )
      .map((tile) => tile.index);
  }
  if (kind === "triple-monopoly") {
    const byCountry = new Map<string, number[]>();
    for (const tile of board) {
      if (tile.kind !== "city") continue;
      const list = byCountry.get(tile.country) ?? [];
      list.push(tile.index);
      byCountry.set(tile.country, list);
    }
    const tiles: number[] = [];
    for (const group of byCountry.values()) {
      if (group.every((index) => getProperty(state, index)?.owner === winner)) {
        tiles.push(...group);
      }
    }
    return tiles;
  }
  if (kind === "line-monopoly") {
    const side = board.length / 4;
    const tiles: number[] = [];
    for (let edge = 0; edge < 4; edge++) {
      const start = edge * side;
      const buyable: number[] = [];
      for (let offset = 0; offset <= side; offset++) {
        const index = (start + offset) % board.length;
        const tile = board[index];
        if (tile && (tile.kind === "city" || tile.kind === "resort")) {
          buyable.push(index);
        }
      }
      if (
        buyable.length > 0 &&
        buyable.every((index) => getProperty(state, index)?.owner === winner)
      ) {
        tiles.push(...buyable);
      }
    }
    return tiles;
  }
  return [];
}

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

type GameTool = "journal" | "proof" | "room" | null;

/**
 * The board fills the screen and the interface keeps to its edges: players in
 * the corners, clock and tools at the top, the current action at the bottom.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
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
  useEffect(() => {
    if (boardZoomAvailable) {
      void loadPauseMenu().catch(() => {});
      return;
    }
    const timer = window.setTimeout(
      () => void loadPauseMenu().catch(() => {}),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [boardZoomAvailable]);
  const { serverState, busy, history, reducedMotion } = useDirector();
  const seatGlbIds = room.lobby
    ? (Object.fromEntries(
        room.lobby.seats.map((s) => [s.seat, s.glbId ?? null]),
      ) as Partial<Record<Seat, string | null>>)
    : EMPTY_GLB_IDS;
  const [pauseOpen, setPauseOpen] = useState(game.pause?.kind === "paused");
  const [pauseSettingsTab, setPauseSettingsTab] = useState<SettingsTab>();
  const soloMenuPause = useRef(game.pause?.kind === "paused");
  const menuShouldPause = useRef(true);
  const [menuPauses, setMenuPauses] = useState(true);
  const soloObservedPause = useRef(game.pause?.kind === "paused");
  const [tool, setTool] = useState<GameTool>(null);
  const [rollAnchor, setRollAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  // The finished board stays one click away behind the podium.
  const [boardOf, setBoardOf] = useState<string | null>(null);
  const boardShown = boardOf === game.gameId;
  const [saleSelection, setSaleSelection] = useState<{
    gameId: string;
    pending: PublicState["pending"];
    tile: number;
  } | null>(null);
  const moves = useMoneyMoves();
  const overlayTrigger = useRef<HTMLButtonElement | null>(null);
  const toolRef = useRef<HTMLElement | null>(null);
  const answerRef = useRef<HTMLDivElement | null>(null);
  const rosterRef = useRef<HTMLElement | null>(null);
  const decidingSeat = game.pending?.seat ?? game.activeSeat;
  const authoritative = serverState ?? game;
  const ended = game.status === "finished" && game.result !== null && !busy;
  const podium = ended && !boardShown;
  const won = useMemo(
    () =>
      ended && game.result
        ? winningTileIndices(game, game.result.winner, game.result.kind)
        : [],
    [ended, game],
  );
  const lit = boardShown && won.length > 0 ? won : null;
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
  const matchFinished = authoritative.status === "finished";
  const clock = useMemo<MatchClockState>(
    () => ({
      deadline: authoritative.matchDeadline,
      finished: matchFinished,
      pausedAt,
    }),
    [authoritative.matchDeadline, matchFinished, pausedAt],
  );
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
        soloObservedPause.current = false;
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
  const seats = game.players.map((player) => player.seat);
  const crowded = seats.length > ECONOMY.maximumPlayers;
  useLayoutEffect(() => {
    const roster = rosterRef.current;
    const shell = roster?.closest<HTMLElement>(".game-shell");
    if (!roster || !shell) return;
    const compactMedia = window.matchMedia("(max-width: 1050px)");
    let lastClearance: number | null = null;
    const setClearance = (next: number | null) => {
      if (next === lastClearance) return;
      lastClearance = next;
      if (next === null) {
        shell.style.removeProperty("--chat-bottom");
      } else {
        shell.style.setProperty("--chat-bottom", `${next}px`);
      }
    };
    const updateChatBottom = () => {
      if (compactMedia.matches) {
        setClearance(null);
        return;
      }
      let minTop = Number.POSITIVE_INFINITY;
      for (const card of roster.querySelectorAll<HTMLElement>(
        '.player-card[data-corner="bottom-right"]',
      )) {
        for (const el of [
          card,
          card.querySelector<HTMLElement>(".player-card-body"),
          card.querySelector<HTMLElement>(".player-name"),
          card.querySelector<HTMLElement>(".player-medallion"),
        ]) {
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && rect.top < minTop) {
            minTop = rect.top;
          }
        }
      }
      if (Number.isFinite(minTop)) {
        setClearance(Math.max(0, Math.ceil(window.innerHeight - minTop) + 10));
      } else {
        setClearance(null);
      }
    };
    const resizeObserver = new ResizeObserver(updateChatBottom);
    const observeTargets = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(roster);
      for (const card of roster.querySelectorAll<HTMLElement>(
        '.player-card[data-corner="bottom-right"]',
      )) {
        resizeObserver.observe(card);
        const body = card.querySelector<HTMLElement>(".player-card-body");
        if (body) resizeObserver.observe(body);
      }
    };
    observeTargets();
    const mutationObserver = new MutationObserver((records) => {
      if (
        records.some(
          (record) =>
            record.target === roster || roster.contains(record.target),
        )
      ) {
        observeTargets();
      }
      updateChatBottom();
    });
    mutationObserver.observe(roster, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "class",
        "data-crowded",
        "data-corner",
        "data-rank",
        "data-absent",
      ],
    });
    mutationObserver.observe(shell, {
      childList: true,
    });
    updateChatBottom();
    window.addEventListener("resize", updateChatBottom);
    compactMedia.addEventListener("change", updateChatBottom);
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", updateChatBottom);
      compactMedia.removeEventListener("change", updateChatBottom);
      shell.style.removeProperty("--chat-bottom");
    };
  }, []);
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
  const saleSelected =
    salePending &&
    !busy &&
    room.connection === "online" &&
    saleSelection?.gameId === authoritative.gameId &&
    saleSelection.pending === salePending &&
    saleTargets.includes(saleSelection.tile)
      ? saleSelection.tile
      : null;
  const decisionSelected = salePending
    ? saleSelected
    : ended && !inspectorOpen
      ? null
      : selected;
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
    const trigger = overlayTrigger.current;
    overlayTrigger.current = null;
    trigger?.focus();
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
    if (tool === null && !inspectorOpen) return;
    const closeOverlays = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector("dialog[open]")) return;
      try {
        if (document.querySelector("[popover]:popover-open")) return;
      } catch {
        // Ignore unsupported :popover-open selector in older engines.
      }
      const trigger = overlayTrigger.current;
      overlayTrigger.current = null;
      setTool(null);
      setInspectorOpen(false);
      trigger?.focus();
    };
    window.addEventListener("keydown", closeOverlays);
    return () => {
      window.removeEventListener("keydown", closeOverlays);
    };
  }, [tool, inspectorOpen]);
  const botRoster = useMemo(
    () =>
      authoritative.status === "active" ? replaceableBots(authoritative) : [],
    [authoritative],
  );
  return (
    <>
      <div className="board-stage" inert={podium}>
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
              won={lit}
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

      {game.status === "active" && !podium && (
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
      <Weather state={game} showLabel={!podium} />
      <WorldNotice state={game} />
      <CardMoment obscured={pauseOpen} ownSeat={sharedScreen ? null : own} />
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

      <Scoreboard
        game={game}
        clock={clock}
        ended={ended}
        connection={room.connection}
        leaving={room.leaving}
        onReconnect={room.reconnect}
        onPauseMenu={() => openPauseMenu()}
        championship={
          !ended && (
            <ChampionshipChip
              state={game}
              disabled={pickTargets !== null || salePending !== null}
              onInspect={inspectTile}
            />
          )
        }
      >
        <StreamerToggle
          enabled={streamer}
          onChange={onStreamerChange}
          compact
        />
        <SoundToggle compact />
        {!podium && (
          <>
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
              <Icon name="target" size={20} />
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
              <Icon name="journal" size={20} />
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
                size={20}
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
              <Icon name="sliders" size={20} />
            </button>
          </>
        )}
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
          <Icon name="people" size={20} />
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
          <Icon name="book" size={20} />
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
          <Icon name="pause" size={20} />
        </button>
      </Scoreboard>

      <div className="match-alerts">
        <LeaderNews lobby={room.lobby} own={own} mySeats={mySeats} />
        <MatchNews own={own} seatGlbIds={seatGlbIds} mySeats={mySeats} />
      </div>

      <section
        ref={rosterRef}
        className="player-roster"
        data-crowded={crowded}
        aria-label={t("Joueurs de la partie", "Players", "Người chơi")}
      >
        {game.players.map((player) => {
          const onDevice = mySeats.includes(player.seat);
          const presence = room.lobby?.seats.find(
            (entry) => entry.seat === player.seat,
          );
          const gone =
            player.control === "human" &&
            !player.bankrupt &&
            !(presence?.online ?? false);
          const speech = room.chat.findLast(
            (line) => line.seat === player.seat && line.name === player.name,
          );
          return (
            <PlayerHud
              key={player.seat}
              player={player}
              game={game}
              seats={seats}
              active={decidingSeat === player.seat && game.status === "active"}
              own={player.seat === own}
              shared={sharedScreen}
              onDevice={onDevice}
              online={presence?.online ?? false}
              gone={gone}
              swap={
                !leader || onDevice
                  ? null
                  : player.control === "bot" && !player.bankrupt
                    ? "bot"
                    : null
              }
              swapOpen={tool === "room"}
              onSwap={(button) => showTool("room", button)}
              pausedAt={pausedAt}
              moves={moves}
              glbId={seatGlbIds?.[player.seat]}
              speech={speech}
              partyThrows={
                own !== null &&
                game.config.partyThrows !== false &&
                game.status === "active"
              }
              reactionDisabled={
                cooling || room.chatLimited || room.connection !== "online"
              }
              onReact={(target, kind) => {
                room.reactTo(target, kind);
                setCooling(true);
              }}
            />
          );
        })}
      </section>

      <AnimatePresence mode="wait">
        {ended && game.result ? (
          <motion.section
            key="finished"
            className="match-end-panel"
            aria-labelledby={podium ? "winner-heading" : undefined}
            aria-label={
              podium ? undefined : t("Fin de partie", "Match over", "Hết ván")
            }
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            <MatchResults
              reducedMotion={reducedMotion}
              players={game.players}
              result={game.result}
              won={won}
              config={game.config}
              board={boardShown}
              onBoard={(shown) => setBoardOf(shown ? game.gameId : null)}
              leader={leader}
              leaderName={leaderName}
              disabled={room.connection !== "online"}
              onLobby={room.returnToLobby}
              onLeave={onLeave}
              onJournal={(button) => showTool("journal", button)}
              leaving={room.leaving}
              seatGlbIds={seatGlbIds}
              mySeats={mySeats}
            />
          </motion.section>
        ) : (
          <motion.div
            key="decision"
            ref={answerRef}
            className="contextual-action"
            tabIndex={-1}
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
                onClearSale={() => setSaleSelection(null)}
                picked={picked}
                onPick={choosePick}
                place={answerRef}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      <Suspense fallback={null}>
        <AnimatePresence>
          {inspectorOpen && (
            <CityCard
              key="city-card"
              state={game}
              seat={controlSeat}
              selected={selected}
              onClose={closeTools}
            />
          )}
        </AnimatePresence>
      </Suspense>
      <AnimatePresence>
        {tool && (
          <motion.section
            id="game-tool-panel"
            ref={toolRef}
            key={tool}
            className={`tool-drawer tool-drawer--${tool}`}
            aria-labelledby="tool-title"
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, pointerEvents: "none" }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            {tool === "journal" && (
              <span className="journal-rings" aria-hidden="true">
                {[1, 2, 3, 4, 5, 6, 7].map((ring) => (
                  <i key={ring} />
                ))}
              </span>
            )}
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
                <Icon name="close" size={20} />
              </button>
            </div>
            {tool === "journal" && (
              <div className="journal" tabIndex={-1}>
                <ol>
                  {journalEntries.map((item) => (
                    <li key={item.key}>{item.content}</li>
                  ))}
                </ol>
                {journalEntries.length === 0 && (
                  <p className="journal-empty">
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
                lastRoll={game.lastRoll}
                onHelp={() => {
                  closeTools();
                  onHelp();
                }}
              />
            )}
            {tool === "room" && (
              <div className="room-tool">
                <div>
                  <div className="room-tool-code">
                    <span>
                      {t("Code de votre salle", "Room code", "Mã phòng")}
                    </span>
                    <strong>
                      {streamer
                        ? t("Code masqué", "Code hidden", "Đã ẩn mã")
                        : credentials.roomCode}
                    </strong>
                    <button
                      type="button"
                      className="button ink"
                      onClick={() => void copyRoom()}
                    >
                      <Icon name={copied ? "check" : "copy"} size={20} />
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
                      <Icon name="crown" size={16} />
                      {t(
                        `Chef de salle : ${leaderName ?? "-"}`,
                        `Room leader: ${leaderName ?? "-"}`,
                        `Chủ phòng · ${leaderName ?? "-"}`,
                      )}
                    </p>
                  )}
                </div>
                <div className="room-tool-people">
                  <WaitingRoom
                    lobby={room.lobby}
                    bots={botRoster}
                    leader={leader}
                    disabled={room.connection !== "online"}
                    onAdmit={room.admit}
                    onDeny={room.deny}
                    onReplaceBot={room.replaceBot}
                  />
                  {leader && (
                    <ReplaceBots state={authoritative} lobby={room.lobby} />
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
        <PauseMenuSlot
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
