import {
  type ComponentProps,
  type ComponentType,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getBoard } from "../shared/board/index.js";
import type { GameConfig, PublicState, Seat } from "../shared/engine/index.js";
import { resortFestivals } from "../shared/engine/index.js";
import type { RoomConfig, RoomCredentials } from "../shared/protocol/index.js";
import {
  MAX_SPECTATORS,
  RoomCodeSchema,
  RoomConfigSchema,
} from "../shared/protocol/index.js";
import { useGameAudio } from "./audio/useGameAudio.js";
import { BOARD_ZOOM } from "./board-view.js";
import { director, useDirector } from "./director/director.js";
import { translate as t, useLocale } from "./i18n.js";
import {
  enterRoom,
  forgetCredentials,
  readCredentials,
  spectatorCredentials,
  useRoom,
} from "./net/room.js";
import { useCloudflarePing } from "./net/use-cloudflare-ping.js";
import {
  loadedHelpDialog,
  loadedMatchView,
  loadHelpDialog,
  loadMatchView,
  loadPauseMenu,
  preloadMatch,
} from "./preload.js";
import {
  clearAllCustomGlbs,
  EMPTY_GLB_IDS,
  initialGlbIds,
} from "./scene/glb-registry.js";
import { updateSettings, useSettings } from "./settings/store.js";
import { unlockSound } from "./sound.js";
import ActionButton from "./ui/ActionButton.js";
import { initialLooks } from "./ui/Characters.js";
import type HelpDialog from "./ui/HelpDialog.js";
import Home, { type HomeFormError } from "./ui/Home.js";
import Icon from "./ui/Icon.js";
import InvitationEntry from "./ui/InvitationEntry.js";
import Lobby from "./ui/Lobby.js";
import Logo from "./ui/Logo.js";
import MatchLoadBoundary from "./ui/MatchLoadBoundary.js";
import type MatchView from "./ui/MatchView.js";
import NetworkStatus from "./ui/NetworkStatus.js";
import type { SettingsTab } from "./ui/PauseMenu.js";
import { PauseMenuSlot } from "./ui/PauseMenuLoading.js";
import { ReactionFlight } from "./ui/Reactions.js";
import ReconnectButton from "./ui/ReconnectButton.js";
import { RoomChat } from "./ui/RoomChat.js";
import { deviceSeats } from "./ui/RoomPeople.js";
import SceneBoundary from "./ui/SceneBoundary.js";
import SoundToggle from "./ui/SoundToggle.js";
import StartOrderMoment from "./ui/StartOrderMoment.js";
import StreamerToggle from "./ui/StreamerToggle.js";
import {
  EditorLoadErrorText,
  handleDialogCancel,
  useModalDialog,
} from "./ui/useModalDialog.js";
import { AudienceChat, WatchGate } from "./ui/WatchBanner.js";
import "./App.css";
import "./phone.css";

const BoardFallback = lazy(() => import("./ui/BoardFallback.js"));
const BoardScene = lazy(() => import("./scene/BoardScene.js"));
// Viewer cheers load only when a cheer arrives or a viewer opens a room.
const CheerBurst = lazy(() =>
  import("./ui/CheerBurst.js").then((m) => ({ default: m.CheerBurst })),
);

type MatchViewProps = ComponentProps<typeof MatchView>;
type HelpDialogProps = ComponentProps<typeof HelpDialog>;

function MatchViewSlot(props: MatchViewProps) {
  const { t } = useLocale();
  const [View, setView] = useState<ComponentType<MatchViewProps> | null>(() =>
    loadedMatchView(),
  );
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (View || error) return;
    let active = true;
    loadMatchView().then(
      (mod) => {
        if (active) setView(() => mod.default);
      },
      (err) => {
        if (active) setError(err);
      },
    );
    return () => {
      active = false;
    };
  }, [View, error]);

  if (error) throw error;
  if (View) return <View {...props} />;
  return (
    <div className="scene-loading">
      <span className="spinner" />
      {t("Votre plateau prend place…", "Loading board…", "Đang tải bàn cờ…")}
    </div>
  );
}

function HelpDialogErrorFallback({
  onRetry,
  onClose,
}: {
  onRetry: () => void;
  onClose: () => void;
}) {
  useLocale();
  const ref = useModalDialog(true, onClose, { restoreFocus: true });
  return (
    <dialog
      ref={ref}
      className="pause-dialog pause-dialog--loading"
      aria-labelledby="help-load-error-heading"
      onCancel={handleDialogCancel(onClose)}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
    >
      <header className="toy-plate pause-loading-head">
        <h2 id="help-load-error-heading" className="stroked">
          {t("Comment jouer", "How to play", "Cách chơi")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Fermer les règles", "Close rules", "Đóng luật chơi")}
          onClick={onClose}
        >
          <Icon name="close" size={23} />
        </button>
      </header>
      <div className="scene-loading" role="alert">
        <p>
          {t(
            "Impossible de charger les règles. Vérifiez votre connexion puis réessayez.",
            "Could not load the rules. Check your connection and try again.",
            "Không thể tải hướng dẫn chơi. Hãy kiểm tra kết nối rồi thử lại.",
          )}
        </p>
        <div className="match-load-error-actions">
          <button type="button" className="button primary" onClick={onRetry}>
            {t("Réessayer", "Retry", "Thử lại")}
          </button>
          <button type="button" className="button secondary" onClick={onClose}>
            {t("Fermer", "Close", "Đóng")}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function reloadForChunkRetry(): boolean {
  if (typeof window !== "undefined") {
    try {
      window.location.reload();
      return true;
    } catch {
      // Fall back when navigation is unavailable.
    }
  }
  return false;
}

function HelpDialogSlot(props: HelpDialogProps) {
  const [Dialog, setDialog] = useState<ComponentType<HelpDialogProps> | null>(
    () => loadedHelpDialog(),
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!props.open) setFailed(false);
  }, [props.open]);

  useEffect(() => {
    if (Dialog || failed || !props.open) return;
    let active = true;
    loadHelpDialog().then(
      (mod) => {
        if (active) setDialog(() => mod.default);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [Dialog, failed, props.open]);

  if (Dialog) return <Dialog {...props} />;
  if (failed && props.open) {
    return (
      <HelpDialogErrorFallback
        onRetry={() => {
          if (!reloadForChunkRetry()) setFailed(false);
        }}
        onClose={props.onClose}
      />
    );
  }
  return null;
}

const SpectatorBar = lazy(() =>
  import("./ui/SpectatorBar.js").then((m) => ({ default: m.SpectatorBar })),
);
const WelcomeCharacterDialog = lazy(
  () => import("./ui/WelcomeCharacterDialog.js"),
);

const DEFAULT_CONFIG = RoomConfigSchema.parse({});

function WelcomeCharacterErrorFallback({ onClose }: { onClose: () => void }) {
  useLocale();
  const ref = useModalDialog(true, onClose);
  return (
    <dialog
      ref={ref}
      className="welcome-character-dialog"
      aria-labelledby="welcome-character-error-heading"
      onCancel={handleDialogCancel(onClose)}
    >
      <div className="welcome-character-top">
        <h2 id="welcome-character-error-heading">
          {t("Choisir un personnage", "Choose a character", "Chọn nhân vật")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Fermer", "Close", "Đóng")}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="welcome-character-body">
        <EditorLoadErrorText />
      </div>
      <div className="welcome-character-footer">
        <button type="button" className="button primary" onClick={onClose}>
          {t("Fermer", "Close", "Đóng")}
        </button>
      </div>
    </dialog>
  );
}

function App() {
  const watch = new URLSearchParams(window.location.search).has("watch");
  useLocale();
  const [matchRetryKey, setMatchRetryKey] = useState(0);
  const [invitationCode, setInvitationCode] = useState<string | null>(
    () =>
      new URLSearchParams(window.location.search)
        .get("room")
        ?.trim()
        .toUpperCase() ?? null,
  );
  const invalidInvitation =
    invitationCode !== null &&
    !RoomCodeSchema.safeParse(invitationCode).success;
  const [watchCode, setWatchCode] = useState<string | null>(
    () =>
      (new URLSearchParams(window.location.search).get("watch") === "1"
        ? invitationCode
        : new URLSearchParams(window.location.search).get("watch")
      )
        ?.trim()
        .toUpperCase() ?? null,
  );
  const [watchError, setWatchError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<RoomCredentials | null>(() => {
    // A watch link never reuses a saved seat; the page checks the room first.
    if (watchCode !== null) return null;
    const saved = readCredentials();
    return invitationCode !== null && saved?.roomCode !== invitationCode
      ? null
      : saved;
  });
  useEffect(() => {
    if (!credentials) {
      preloadMatch();
      return;
    }
    void loadMatchView()
      .then(() => loadPauseMenu())
      .catch(() => {
        // MatchLoadBoundary handles chunk failures if the match opens while offline.
      });
  }, [credentials]);
  function retryMatchLoad() {
    setMatchRetryKey((key) => key + 1);
    reloadForChunkRetry();
  }
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem("polytour-name") ?? "";
    } catch {
      return "";
    }
  });
  const [joinCode, setJoinCode] = useState("");
  const [streamer, setStreamer] = useState(() => {
    try {
      return localStorage.getItem("polytour.streamer") === "true";
    } catch {
      return false;
    }
  });
  const streamerRef = useRef(streamer);
  function changeStreamer(enabled: boolean) {
    streamerRef.current = enabled;
    setStreamer(enabled);
    try {
      localStorage.setItem("polytour.streamer", String(enabled));
    } catch {
      // Keep the preference working for this session without browser storage.
    }
  }
  useEffect(() => {
    if (!streamer) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    if (/^\/rooms\//.test(url.pathname)) url.pathname = "/";
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [streamer]);
  const [config, setConfig] = useState<RoomConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(false);
  const entering = useRef(false);
  const [formError, setFormError] = useState<HomeFormError>(null);
  // Null follows the active pawn; an explicit inspection stays pinned to its match.
  const [selection, setSelection] = useState<{
    gameId: string | null;
    tile: number;
  } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpLoaded, setHelpLoaded] = useState(false);
  const [welcomeCharacterOpen, setWelcomeCharacterOpen] = useState(false);
  const [homeSettingsTab, setHomeSettingsTab] = useState<SettingsTab | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [copiedWatch, setCopiedWatch] = useState(false);
  const [audienceHidden, setAudienceHidden] = useState(false);
  const {
    boardZoom: zoom,
    boardViewLocked: viewLocked,
    graphics,
  } = useSettings();
  const lowGraphics = graphics === "low";
  const [viewResetKey, setViewResetKey] = useState(0);
  const [previewZoomAvailable, setPreviewZoomAvailable] = useState(false);
  function resetBoardView() {
    updateSettings({ boardZoom: BOARD_ZOOM.default });
    setViewResetKey((key) => key + 1);
  }
  const debug =
    import.meta.env.DEV ||
    new URLSearchParams(window.location.search).has("debug");
  const { serverState, viewState, reducedMotion } = useDirector();
  const room = useRoom(credentials, (reason) => {
    clearAllCustomGlbs();
    forgetCredentials();
    setCredentials(null);
    setWatchCode(null);
    setWatchError(null);
    setInvitationCode(null);
    setJoinCode("");
    setHomeSettingsTab(null);
    setHelpOpen(false);
    setWelcomeCharacterOpen(false);
    setConfig((current) => ({ ...current, randomnessMode: "secure" }));
    director.reset(null);
    setSelection(null);
    window.history.replaceState(null, "", window.location.pathname);
    setFormError({ from: "play", message: reason });
  });
  const lobbyGlbIds = room.lobby
    ? (Object.fromEntries(
        room.lobby.seats.map((s) => [s.seat, s.glbId ?? null]),
      ) as Partial<Record<Seat, string | null>>)
    : EMPTY_GLB_IDS;
  const lobbyCustomGlbSeats = room.lobby
    ? deviceSeats(room.lobby, room.you?.seat ?? null)
    : [];
  useGameAudio(lobbyCustomGlbSeats);
  useEffect(() => {
    if (watchCode === null || credentials) return;
    // Only a code that passes the room-code schema ever reaches the request.
    const parsedCode = RoomCodeSchema.safeParse(watchCode);
    if (!parsedCode.success) {
      setWatchError(
        t(
          "Ce code de partie n’est pas valide.",
          "This room code is not valid.",
          "Mã phòng không hợp lệ.",
        ),
      );
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(
          `/api/rooms/${encodeURIComponent(parsedCode.data)}`,
          {
            signal: controller.signal,
          },
        );
        if (response.status === 404) {
          setWatchError(
            t(
              "Cette partie n’existe pas ou a expiré.",
              "This match does not exist or has expired.",
              "Trận này không tồn tại hoặc đã hết hạn.",
            ),
          );
          return;
        }
        if (!response.ok) throw new Error("Room unavailable");
        const body = (await response.json()) as {
          lobby?: { spectators?: { enabled: boolean; count: number } };
        };
        const spectators = body.lobby?.spectators;
        if (!spectators?.enabled) {
          setWatchError(
            t(
              "Le chef de salle n’a pas ouvert l’accès spectateur.",
              "The room leader has not opened this match for watching.",
              "Chủ phòng chưa bật chế độ xem trận.",
            ),
          );
          return;
        }
        if (spectators.count >= MAX_SPECTATORS) {
          setWatchError(
            t(
              "Trop de spectateurs regardent déjà cette partie.",
              "Too many people are already watching this match.",
              "Trận này đã đủ khán giả.",
            ),
          );
          return;
        }
        director.reset(null);
        setCredentials(spectatorCredentials(parsedCode.data));
      } catch {
        if (!controller.signal.aborted)
          setWatchError(
            t(
              "Impossible d’ouvrir la partie. Réessayez.",
              "Could not open the match. Try again.",
              "Không mở được trận. Hãy thử lại.",
            ),
          );
      }
    })();
    return () => controller.abort();
  }, [watchCode, credentials]);

  useEffect(() => {
    const resetViewport = () => window.scrollTo(0, 0);
    window.addEventListener("orientationchange", resetViewport);
    window.addEventListener("resize", resetViewport);
    return () => {
      window.removeEventListener("orientationchange", resetViewport);
      window.removeEventListener("resize", resetViewport);
    };
  }, []);
  const requestLandscape = async () => {
    try {
      if (!document.fullscreenElement)
        await document.documentElement.requestFullscreen?.();
    } catch {
      // Ignore fullscreen rejection on browsers that disallow it (e.g. iOS Safari).
    }
    try {
      const orientation = screen.orientation as
        | { lock?: (mode: string) => Promise<void> }
        | undefined;
      await orientation?.lock?.("landscape");
    } catch {
      // Ignore orientation lock rejection when unsupported.
    }
  };
  const cloudflarePing = useCloudflarePing(debug, room.connection);
  const serverConfigKey = room.lobby ? JSON.stringify(room.lobby.config) : null;
  const activePosition = viewState?.players.find(
    (player) => player.seat === viewState.activeSeat,
  )?.position;
  useEffect(() => {
    if (serverConfigKey)
      setConfig(RoomConfigSchema.parse(JSON.parse(serverConfigKey) as unknown));
  }, [serverConfigKey]);
  const settingsDirty =
    serverConfigKey !== null && JSON.stringify(config) !== serverConfigKey;
  // Play opens a lobby with three bots; a code joins a friend's room instead.
  async function enter(join = false) {
    if (entering.current) return;
    const cleanName = name.trim();
    const code = (invitationCode ?? joinCode).trim().toUpperCase();
    if (!cleanName) {
      setFormError({
        from: "play",
        message: t(
          "Choisissez un nom pour prendre place sur le plateau.",
          "Enter a player name.",
          "Nhập tên người chơi.",
        ),
      });
      document.getElementById("player-name")?.focus();
      return;
    }
    if (join && !RoomCodeSchema.safeParse(code).success) {
      setFormError({
        from: "join",
        message: t(
          "Le code de salle contient six lettres ou chiffres.",
          "Room codes contain six letters or digits.",
          "Mã phòng gồm 6 chữ cái hoặc chữ số.",
        ),
      });
      document.getElementById("room-code")?.focus();
      return;
    }
    entering.current = true;
    setLoading(true);
    setFormError(null);
    void loadMatchView().catch(() => {});
    try {
      const entered = await enterRoom(
        cleanName,
        join ? config : { ...config, randomnessMode: "secure" },
        join ? code : undefined,
        join ? 0 : (config.capacity ?? 4) - 1,
        join && watch,
        join && watch ? undefined : initialLooks(),
        join && watch ? undefined : initialGlbIds(),
      );
      clearAllCustomGlbs();
      try {
        localStorage.setItem("polytour-name", cleanName);
      } catch {
        // Entering a room still works when browser storage is unavailable.
      }
      director.reset(null);
      setCredentials(entered);
      setWelcomeCharacterOpen(false);
      window.history.replaceState(
        null,
        "",
        watch
          ? window.location.href
          : streamerRef.current
            ? window.location.pathname
            : `${window.location.pathname}?room=${entered.roomCode}`,
      );
    } catch (error) {
      setFormError({
        from: join ? "join" : "play",
        message:
          error instanceof Error
            ? error.message
            : t(
                "Impossible d’ouvrir la partie. Réessayez.",
                "Could not open the game. Try again.",
                "Không mở được trò chơi. Hãy thử lại.",
              ),
      });
    } finally {
      entering.current = false;
      setLoading(false);
    }
  }
  async function leave(): Promise<boolean> {
    const watching = credentials?.token === "";
    if (!(await room.leave())) return false;
    clearAllCustomGlbs();
    // A viewer never held a seat, so a saved seat in this tab stays.
    if (!watching) forgetCredentials();
    setCredentials(null);
    setWatchCode(null);
    setWatchError(null);
    setInvitationCode(null);
    setJoinCode("");
    setFormError(null);
    setWelcomeCharacterOpen(false);
    setConfig((current) => ({ ...current, randomnessMode: "secure" }));
    director.reset(null);
    setSelection(null);
    window.history.replaceState(null, "", window.location.pathname);
    return true;
  }
  async function copyRoom() {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/?room=${credentials.roomCode}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }
  async function copyWatch() {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/?watch=${credentials.roomCode}`,
      );
      setCopiedWatch(true);
      setTimeout(() => setCopiedWatch(false), 2500);
    } catch {
      setCopiedWatch(false);
    }
  }
  const game = viewState ?? serverState;
  const currentGameId = game?.gameId ?? null;
  const gameStatus = game?.status ?? null;
  const previousMatchRef = useRef<{
    gameId: string | null;
    status: PublicState["status"] | null;
  }>({ gameId: null, status: null });
  useEffect(() => {
    const previous = previousMatchRef.current;
    previousMatchRef.current = { gameId: currentGameId, status: gameStatus };
    if (
      currentGameId === null ||
      currentGameId !== previous.gameId ||
      (gameStatus === "finished" && previous.status !== "finished") ||
      (gameStatus === "active" && previous.status === "finished")
    ) {
      setSelection(null);
    }
  }, [currentGameId, gameStatus]);
  const selected =
    selection && selection.gameId === currentGameId ? selection.tile : null;
  const selectTile = (tile: number) =>
    setSelection({ gameId: currentGameId, tile });
  const isGame = credentials && game;
  const activeScreen =
    watchCode !== null && !credentials
      ? "watch-gate"
      : !credentials
        ? invitationCode !== null
          ? "invitation"
          : "home"
        : !game
          ? "lobby"
          : "match";
  const previousScreen = useRef(activeScreen);
  useLayoutEffect(() => {
    if (previousScreen.current === activeScreen) return;
    previousScreen.current = activeScreen;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [activeScreen]);
  useEffect(() => {
    if (isGame) setHomeSettingsTab(null);
  }, [isGame]);
  // Room controls stay steady while a quick change awaits its answer: the
  // room hook already drops a second command until the first is answered.
  const roomOffline = room.leaving || room.connection !== "online";
  const previewConfig: GameConfig = {
    ...config,
    gameId: "preview",
    boardRule:
      room.lobby?.boardRule ??
      (config.capacity === 6
        ? "six"
        : config.capacity === 8
          ? "eight"
          : "country"),
    economyRule: room.lobby?.economyRule ?? "reference",
    hotelPurchaseRule: room.lobby?.hotelPurchaseRule ?? "staged-hotels",
    sellBackPercent: room.lobby?.sellBackPercent ?? 100,
    worldTourRule: room.lobby?.worldTourRule ?? "free-and-own",
    fourResortRent: room.lobby?.fourResortRent ?? true,
    buildAfterBuyout: room.lobby?.buildAfterBuyout ?? true,
    trollChance: room.lobby ? room.lobby.trollChance === true : true,
    marketEvents: room.lobby ? room.lobby.marketEvents === true : true,
    sellBeyondDebt: room.lobby ? room.lobby.sellBeyondDebt === true : true,
    taiXiuTile: room.lobby ? room.lobby.taiXiuTile === true : true,
    roundPowerCut: room.lobby ? room.lobby.roundPowerCut === true : true,
    skillCards: room.lobby ? room.lobby.skillCards === true : true,
    activeSkills: room.lobby ? room.lobby.activeSkills === true : true,
    trollSkills: room.lobby ? room.lobby.trollSkills === true : true,
    ...(room.lobby
      ? room.lobby.trollScaleRule
        ? { trollScaleRule: room.lobby.trollScaleRule }
        : {}
      : { trollScaleRule: "50-400" as const }),
    disasterRules: room.lobby ? room.lobby.disasterRules === true : true,
    huntRules: room.lobby ? room.lobby.huntRules === true : true,
    partyRules: room.lobby ? room.lobby.partyRules === true : true,
    copiedShields: room.lobby ? room.lobby.copiedShields === true : true,
    skillTargets: room.lobby ? room.lobby.skillTargets === true : true,
    auctionRule: room.lobby ? (room.lobby.auctionRule ?? "classic") : "quick",
    chanceRule: room.lobby?.chanceRule ?? "reworked",
    resortFestivals: room.lobby ? resortFestivals(room.lobby) : false,
    escapeCard: room.lobby ? room.lobby.escapeCard === true : true,
    startLandingBonus: room.lobby
      ? room.lobby.startLandingBonus === true
      : true,
  };
  const you = room.you?.seat ?? null;
  const leader = you !== null && you === room.lobby?.hostSeat;
  const previewBoard = (
    <SceneBoundary
      onError={() => setPreviewZoomAvailable(false)}
      fallback={
        <Suspense
          fallback={
            <div className="scene-loading">
              <span className="spinner" />
              {t(
                "Chargement du plateau…",
                "Loading board…",
                "Đang tải bàn cờ…",
              )}
            </div>
          }
        >
          <BoardFallback
            state={null}
            config={previewConfig}
            onSelect={selectTile}
          />
        </Suspense>
      }
    >
      <Suspense
        fallback={
          <div className="scene-loading">
            <span className="spinner" />
            {t("Chargement du plateau…", "Loading board…", "Đang tải bàn cờ…")}
          </div>
        }
      >
        <BoardScene
          key={previewConfig.boardRule}
          state={null}
          config={previewConfig}
          glbIds={credentials ? lobbyGlbIds : undefined}
          customGlbSeats={credentials ? lobbyCustomGlbSeats : undefined}
          selected={null}
          onSelect={selectTile}
          preview
          zoom={zoom}
          viewResetKey={viewResetKey}
          viewLocked={viewLocked}
          onWebGlAvailableChange={setPreviewZoomAvailable}
          lowGraphics={lowGraphics}
        />
      </Suspense>
    </SceneBoundary>
  );
  return (
    <main
      onPointerDownCapture={unlockSound}
      onKeyDownCapture={unlockSound}
      data-route={
        isGame && getBoard(game.config).length > 32
          ? getBoard(game.config).length
          : undefined
      }
      className={isGame ? "game-shell sunburst" : "lobby-shell sunburst"}
      data-reduced-motion={reducedMotion}
    >
      <StartOrderMoment />
      {isGame && (
        <button
          type="button"
          className="mobile-landscape"
          aria-label={t(
            "Plein écran paysage",
            "Landscape fullscreen",
            "Xoay ngang toàn màn hình",
          )}
          onClick={() => void requestLandscape()}
        >
          <Icon name="fullscreen" size={20} />
        </button>
      )}
      {!isGame && (
        <header className="topbar">
          <span className="brand-button">
            <Logo small={Boolean(isGame)} />
          </span>
          <div className="topbar-right">
            <StreamerToggle enabled={streamer} onChange={changeStreamer} />
            <SoundToggle />
            <button
              type="button"
              className="text-button personal-settings-trigger"
              aria-label={t("Réglages", "Settings", "Cài đặt")}
              title={t("Réglages", "Settings", "Cài đặt")}
              aria-haspopup="dialog"
              aria-expanded={homeSettingsTab !== null}
              onClick={() => setHomeSettingsTab("video")}
            >
              <Icon name="settings" size={18} />
              <span>{t("Réglages", "Settings", "Cài đặt")}</span>
            </button>
            <button
              type="button"
              className="text-button help-button"
              aria-label={t("Comment jouer", "How to play", "Cách chơi")}
              title={t("Comment jouer", "How to play", "Cách chơi")}
              onClick={() => {
                setHelpLoaded(true);
                setHelpOpen(true);
              }}
            >
              <Icon name="book" size={18} />
              <span>{t("Comment jouer", "How to play", "Cách chơi")}</span>
            </button>
            {(credentials || invitationCode !== null || watchCode !== null) && (
              <ActionButton
                type="button"
                className="text-button"
                aria-label={
                  room.leaving
                    ? t("Départ en cours…", "Leaving…", "Đang rời…")
                    : t("Quitter", "Leave", "Rời phòng")
                }
                title={
                  room.leaving
                    ? t("Départ en cours…", "Leaving…", "Đang rời…")
                    : t("Quitter", "Leave", "Rời phòng")
                }
                disabled={loading || room.leaving}
                onClick={() => void leave()}
              >
                <Icon name="exit" size={18} />
                <span>
                  {room.leaving
                    ? t("Départ en cours…", "Leaving…", "Đang rời…")
                    : t("Quitter", "Leave", "Rời phòng")}
                </span>
              </ActionButton>
            )}
          </div>
        </header>
      )}
      {watchCode !== null && !credentials ? (
        <WatchGate message={watchError} onHome={() => void leave()} />
      ) : !credentials ? (
        invitationCode !== null ? (
          <section className="welcome-grid invitation-entry">
            <InvitationEntry
              watch={watch}
              characterOpen={welcomeCharacterOpen}
              name={name}
              onName={setName}
              onOpenCharacter={() => setWelcomeCharacterOpen(true)}
              onJoin={() => void enter(true)}
              loading={loading}
              error={formError?.message ?? null}
              invalid={invalidInvitation}
            />
            <div className="welcome-world">
              <div className="welcome-board-preview">{previewBoard}</div>
            </div>
          </section>
        ) : (
          <Home
            name={name}
            onName={setName}
            code={joinCode}
            onCode={setJoinCode}
            config={config}
            onConfig={setConfig}
            onPlay={() => void enter()}
            onJoin={() => void enter(true)}
            onOpenCharacter={() => setWelcomeCharacterOpen(true)}
            characterOpen={welcomeCharacterOpen}
            loading={loading}
            formError={formError}
            streamer={streamer}
          >
            {previewBoard}
          </Home>
        )
      ) : !game ? (
        <Lobby
          room={room}
          config={config}
          code={credentials.roomCode}
          streamer={streamer}
          copied={copied}
          onCopy={() => void copyRoom()}
          copiedWatch={copiedWatch}
          onCopyWatch={() => void copyWatch()}
          settingsDirty={settingsDirty}
          rulesOpen={homeSettingsTab === "rules"}
          onRules={() => setHomeSettingsTab("rules")}
        >
          {previewBoard}
        </Lobby>
      ) : (
        <MatchLoadBoundary
          resetKey={`${credentials.roomCode}:${game.gameId}:${matchRetryKey}`}
          leaving={room.leaving}
          onRetry={retryMatchLoad}
          onLeave={() => void leave()}
        >
          <MatchViewSlot
            key={matchRetryKey}
            game={game}
            credentials={credentials}
            room={room}
            config={config}
            selected={selected ?? activePosition ?? null}
            onSelect={selectTile}
            viewResetKey={viewResetKey}
            onViewReset={resetBoardView}
            streamer={streamer}
            onStreamerChange={changeStreamer}
            copied={copied}
            copyRoom={copyRoom}
            copiedWatch={copiedWatch}
            copyWatch={copyWatch}
            onLeave={() => void leave()}
            onHelp={() => {
              setHelpLoaded(true);
              setHelpOpen(true);
            }}
            debug={debug}
            cloudflarePing={cloudflarePing}
          />
        </MatchLoadBoundary>
      )}
      {room.reactions.map((event) => (
        <ReactionFlight
          key={event.id}
          event={event}
          reduced={reducedMotion}
          finish={room.finishReaction}
        />
      ))}
      {credentials && (room.you?.seat != null || room.you?.spectator) && (
        <RoomChat
          key={credentials.roomCode}
          lines={room.chat}
          online={room.connection === "online" && !room.leaving}
          limited={room.chatLimited}
          send={room.sendChat}
          inGame={Boolean(isGame)}
          audienceHidden={audienceHidden}
          onToggleAudience={() => setAudienceHidden((hidden) => !hidden)}
        />
      )}
      {credentials && (
        <AudienceChat lines={room.chat} hidden={audienceHidden} />
      )}
      {credentials && (
        <Suspense fallback={null}>
          <CheerBurst
            hidden={audienceHidden}
            cheers={room.cheers}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      )}
      {credentials && room.you?.spectator && (
        <Suspense fallback={null}>
          <SpectatorBar
            onCheer={room.cheer}
            online={room.connection === "online"}
          />
        </Suspense>
      )}
      {credentials &&
        !room.you?.spectator &&
        (room.lobby?.spectators?.count ?? 0) > 0 && (
          <div className="audience-count" role="status">
            {t("Spectateurs", "Viewers", "Khán giả")}:{" "}
            {room.lobby?.spectators?.count}
          </div>
        )}
      {credentials && !game && (
        <div className="lobby-connection" role="status">
          <span className="connection-dot" data-state={room.connection} />
          {room.connection === "online" ? (
            t("Salle connectée", "Room connected", "Đã kết nối phòng")
          ) : room.connection === "offline" ? (
            <>
              {t("Hors ligne", "Offline", "Ngoại tuyến")}
              <ReconnectButton
                leaving={room.leaving}
                onReconnect={room.reconnect}
              />
            </>
          ) : room.connection === "reconnecting" ? (
            t("Reconnexion…", "Reconnecting…", "Đang kết nối lại…")
          ) : (
            t(
              "Connexion à votre salle…",
              "Connecting to your room…",
              "Đang kết nối phòng…",
            )
          )}
        </div>
      )}
      {room.error && (
        <div className="network-error" role="alert">
          <span>{room.error}</span>
          {room.connection !== "online" && (
            <ReconnectButton
              leaving={room.leaving}
              onReconnect={room.reconnect}
            />
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={t(
              "Fermer le message",
              "Dismiss message",
              "Đóng thông báo",
            )}
            onClick={room.clearError}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
      {helpLoaded && (
        <HelpDialogSlot
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          mode={config.randomnessMode}
          config={game?.config ?? previewConfig}
        />
      )}
      {!credentials && welcomeCharacterOpen && (
        <SceneBoundary
          fallback={
            <WelcomeCharacterErrorFallback
              onClose={() => setWelcomeCharacterOpen(false)}
            />
          }
        >
          <Suspense fallback={null}>
            <WelcomeCharacterDialog
              open={welcomeCharacterOpen}
              onClose={() => setWelcomeCharacterOpen(false)}
            />
          </Suspense>
        </SceneBoundary>
      )}
      {!isGame && homeSettingsTab !== null && (
        <PauseMenuSlot
          game={null}
          initialSettingsTab={homeSettingsTab}
          mySeats={[]}
          blocked={false}
          solo={false}
          onRequestPause={() => {}}
          onVote={() => {}}
          onResume={() => {}}
          error={null}
          onClose={() => setHomeSettingsTab(null)}
          onLeave={() => {}}
          onViewReset={resetBoardView}
          zoomAvailable={previewZoomAvailable}
          streamer={streamer}
          onStreamerChange={changeStreamer}
          debugAvailable={debug}
          connection={room.connection}
          ping={cloudflarePing}
          roomDebug={credentials ? room.roomDebug : null}
          ownSeat={room.you?.seat ?? null}
          onDebugActiveChange={room.setDebugActive}
          bank={null}
          rules={
            room.lobby
              ? {
                  config,
                  disabled: !leader || roomOffline,
                  onChange: setConfig,
                  save: leader
                    ? {
                        dirty: settingsDirty,
                        onSave: () => room.settings(config),
                      }
                    : undefined,
                }
              : null
          }
        />
      )}
      {!isGame && debug && (
        <div className="lobby-debug-bar">
          <NetworkStatus
            className="lobby-network"
            ping={cloudflarePing}
            onClick={() => setHomeSettingsTab("debug")}
          />
        </div>
      )}
    </main>
  );
}
export default App;
