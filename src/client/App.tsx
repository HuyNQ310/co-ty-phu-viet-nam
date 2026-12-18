import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ECONOMY } from "../shared/board/index.js";
import type { SeatAppearance } from "../shared/character.js";
import {
  type GameConfig,
  resortFestivals,
  type Seat,
} from "../shared/engine/index.js";
import {
  RoomCodeSchema,
  type RoomConfig,
  RoomConfigSchema,
  type RoomCredentials,
} from "../shared/protocol/index.js";
import { BOARD_ZOOM } from "./board-view.js";
import { director, useDirector } from "./director/director.js";
import { translate as t, useLocale } from "./i18n.js";
import {
  enterRoom,
  forgetCredentials,
  readCredentials,
  useRoom,
} from "./net/room.js";
import { useRoomFaceUrls } from "./net/use-avatar-url.js";
import { useCloudflarePing } from "./net/use-cloudflare-ping.js";
import { updateSettings, useSettings } from "./settings/store.js";
import { unlockSound } from "./sound.js";
import ActionButton from "./ui/ActionButton.js";
import type { CharacterCustomizerCommit } from "./ui/CharacterCustomizer.js";
import {
  getLocalAppearance,
  setDisplayName,
  toAppearanceInput,
  useLocalAppearance,
} from "./ui/character-store.js";
import Icon from "./ui/Icon.js";
import InvitationEntry from "./ui/InvitationEntry.js";
import MatchView from "./ui/MatchView.js";
import PauseMenu, { type SettingsTab } from "./ui/PauseMenu.js";
import { ReactionFlight } from "./ui/Reactions.js";
import {
  LobbySeats,
  PlayerAvatar,
  RoomLock,
  WaitingNotice,
  WaitingRoom,
} from "./ui/RoomPeople.js";
import { QuickSettings } from "./ui/RoomSettings.js";
import {
  BoardFallback,
  Logo,
  NetworkStatus,
  SceneBoundary,
} from "./ui/ShellBits.js";
import StartOrderMoment from "./ui/StartOrderMoment.js";
import StreamerToggle from "./ui/StreamerToggle.js";
import "./App.css";

const BoardScene = lazy(() => import("./scene/BoardScene.js"));
const HelpDialog = lazy(() => import("./ui/HelpDialog.js"));
const CharacterCustomizer = lazy(() => import("./ui/CharacterCustomizer.js"));
const RoomChat = lazy(() =>
  import("./ui/RoomChat.js").then((m) => ({ default: m.RoomChat })),
);

const DEFAULT_CONFIG = RoomConfigSchema.parse({});

function App() {
  useLocale();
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
  const [credentials, setCredentials] = useState<RoomCredentials | null>(() => {
    const saved = readCredentials();
    return invitationCode !== null && saved?.roomCode !== invitationCode
      ? null
      : saved;
  });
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
  const [formError, setFormError] = useState<string | null>(null);
  // Null follows the active pawn; an explicit inspection stays pinned.
  const [selected, setSelected] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [homeSettingsTab, setHomeSettingsTab] = useState<SettingsTab | null>(
    null,
  );
  const [customizerSeat, setCustomizerSeat] = useState<Seat | null>(null);
  const [copied, setCopied] = useState(false);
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
    forgetCredentials();
    setCredentials(null);
    setInvitationCode(null);
    setJoinCode("");
    setHomeSettingsTab(null);
    setCustomizerSeat(null);
    setHelpOpen(false);
    setConfig((current) => ({ ...current, randomnessMode: "secure" }));
    director.reset(null);
    setSelected(null);
    window.history.replaceState(null, "", window.location.pathname);
    setFormError(reason);
  });
  const faceUrls = useRoomFaceUrls(credentials, room.lobby, room.you);
  const localSeat0 = useLocalAppearance(0);
  const roomAppearances = useMemo(() => {
    if (!room.lobby) return undefined;
    const map: Partial<Record<Seat, SeatAppearance>> = {};
    for (const entry of room.lobby.seats) {
      map[entry.seat] = entry.appearance;
    }
    return map;
  }, [room.lobby]);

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
  async function enter(mode: "create" | "join" | "spectate" = "create") {
    if (entering.current) return;
    const join = mode !== "create";
    const spectate = mode === "spectate";
    const cleanName = name.trim();
    const code = (invitationCode ?? joinCode).trim().toUpperCase();
    if (!cleanName) {
      setFormError(
        t(
          "Choisissez un nom pour prendre place sur le plateau.",
          "Enter a player name.",
          "Nhập tên người chơi.",
        ),
      );
      document.getElementById("player-name")?.focus();
      return;
    }
    if (join && !RoomCodeSchema.safeParse(code).success) {
      setFormError(
        t(
          "Le code de salle contient six lettres ou chiffres.",
          "Room codes contain six letters or digits.",
          "Mã phòng gồm 6 chữ cái hoặc chữ số.",
        ),
      );
      return;
    }
    entering.current = true;
    setLoading(true);
    setFormError(null);
    try {
      const entered = await enterRoom(
        cleanName,
        join ? config : { ...config, randomnessMode: "secure" },
        join ? code : undefined,
        join ? 0 : 3,
        spectate,
        spectate ? undefined : toAppearanceInput(getLocalAppearance(0)),
      );
      try {
        localStorage.setItem("polytour-name", cleanName);
      } catch {
        // Entering a room still works when browser storage is unavailable.
      }
      director.reset(null);
      setCredentials(entered);
      window.history.replaceState(
        null,
        "",
        streamerRef.current
          ? window.location.pathname
          : `${window.location.pathname}?room=${entered.roomCode}`,
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : t(
              "Impossible d’ouvrir la partie. Réessayez.",
              "Could not open the game. Try again.",
              "Không mở được trò chơi. Hãy thử lại.",
            ),
      );
    } finally {
      entering.current = false;
      setLoading(false);
    }
  }
  async function leave(): Promise<boolean> {
    if (!(await room.leave())) return false;
    forgetCredentials();
    setCredentials(null);
    setInvitationCode(null);
    setJoinCode("");
    setFormError(null);
    setCustomizerSeat(null);
    setConfig((current) => ({ ...current, randomnessMode: "secure" }));
    director.reset(null);
    setSelected(null);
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
  async function handleCustomizerCommit(commit: CharacterCustomizerCommit) {
    if (!credentials) return;
    room.setAppearance(commit.appearance, commit.seat);
    if (commit.faceAction.kind === "upload") {
      await room.uploadAvatar(commit.faceAction.blob, commit.seat);
    } else if (commit.faceAction.kind === "remove") {
      await room.deleteAvatar(commit.seat);
    }
  }
  const game = viewState ?? serverState;
  const isGame = credentials && game;
  useEffect(() => {
    if (isGame) {
      setHomeSettingsTab(null);
      setCustomizerSeat(null);
    }
  }, [isGame]);
  // Room controls stay steady while a quick change awaits its answer: the
  // room hook already drops a second command until the first is answered.
  const roomOffline = room.leaving || room.connection !== "online";
  const starting = room.pendingOp === "start";
  const previewConfig: GameConfig = {
    ...config,
    gameId: "preview",
    boardRule: room.lobby?.boardRule ?? "country",
    economyRule: room.lobby?.economyRule ?? "reference",
    hotelPurchaseRule: room.lobby?.hotelPurchaseRule ?? "staged-hotels",
    sellBackPercent: room.lobby?.sellBackPercent ?? 100,
    worldTourRule: room.lobby?.worldTourRule ?? "free-and-own",
    fourResortRent: room.lobby?.fourResortRent ?? true,
    buildAfterBuyout: room.lobby?.buildAfterBuyout ?? true,
    marketEvents: room.lobby ? room.lobby.marketEvents === true : true,
    chanceRule: room.lobby?.chanceRule ?? "reworked",
    resortFestivals: room.lobby ? resortFestivals(room.lobby) : false,
    escapeCard: room.lobby ? room.lobby.escapeCard === true : true,
    startLandingBonus: room.lobby
      ? room.lobby.startLandingBonus === true
      : true,
  };
  const you = room.you?.seat ?? null;
  const leader = you !== null && you === room.lobby?.hostSeat;
  const leaderName = room.lobby?.seats.find(
    (entry) => entry.seat === room.lobby?.hostSeat,
  )?.name;
  const seated =
    room.lobby?.seats.filter((seat) => seat.control !== null).length ?? 0;

  const customizerRoomSeat =
    credentials && customizerSeat !== null
      ? room.lobby?.seats.find((entry) => entry.seat === customizerSeat)
      : undefined;

  return (
    <main
      onPointerDownCapture={unlockSound}
      onKeyDownCapture={unlockSound}
      className={isGame ? "game-shell" : "lobby-shell"}
      data-reduced-motion={reducedMotion}
    >
      <StartOrderMoment />
      {!isGame && (
        <header className="topbar">
          <span className="brand-button">
            <Logo small={Boolean(isGame)} />
          </span>
          <div className="topbar-right">
            <StreamerToggle enabled={streamer} onChange={changeStreamer} />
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
              onClick={() => setHelpOpen(true)}
            >
              <Icon name="book" size={18} />
              <span>{t("Comment jouer", "How to play", "Cách chơi")}</span>
            </button>
            {(credentials || invitationCode !== null) && (
              <ActionButton
                type="button"
                className="text-button"
                disabled={loading || room.leaving}
                onClick={() => void leave()}
              >
                {room.leaving
                  ? t("Départ en cours…", "Leaving…", "Đang rời…")
                  : t("Quitter", "Leave", "Rời phòng")}
              </ActionButton>
            )}
          </div>
        </header>
      )}
      {!credentials ? (
        <section
          className={`welcome-grid${invitationCode !== null ? " invitation-entry" : ""}`}
        >
          {invitationCode !== null ? (
            <InvitationEntry
              name={name}
              onName={setName}
              onJoin={() => void enter("join")}
              onSpectate={() => void enter("spectate")}
              loading={loading}
              error={formError}
              invalid={invalidInvitation}
            />
          ) : (
            <div className="welcome-copy">
              <span className="travel-stamp">
                <Icon name="people" size={17} />
                {t(
                  "4 places · amis ou bots",
                  "4 seats · friends or bots",
                  "4 ghế · bạn bè hoặc máy",
                )}
              </span>
              <h1>{t("Nouvelle partie", "New game", "Ván mới")}</h1>
              <p className="welcome-intro">
                {t(
                  "Achetez. Construisez. Améliorez. Encaissez.",
                  "Buy. Build. Upgrade. Collect.",
                  "Mua đất. Xây nhà. Nâng cấp. Thu tiền.",
                )}
              </p>
              <div className="welcome-form">
                <div className="welcome-player-row">
                  <div className="welcome-name-col">
                    <label htmlFor="player-name">
                      {t(
                        "Votre nom de joueur",
                        "Player name",
                        "Tên người chơi",
                      )}
                    </label>
                    <input
                      id="player-name"
                      value={name}
                      maxLength={24}
                      autoComplete="nickname"
                      placeholder={t(
                        "Votre pseudo",
                        "Your nickname",
                        "Biệt danh của bạn",
                      )}
                      onChange={(event) => setName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") void enter();
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="welcome-character-btn"
                    aria-haspopup="dialog"
                    aria-expanded={customizerSeat !== null}
                    onClick={() => setCustomizerSeat(0)}
                  >
                    <PlayerAvatar seat={0} />
                    <span className="welcome-character-meta">
                      <strong>
                        {t("Personnage", "Character", "Nhân vật")}
                      </strong>
                      <small>{setDisplayName(localSeat0.set, t)}</small>
                    </span>
                  </button>
                </div>
                <ActionButton
                  type="button"
                  className="button primary welcome-play"
                  disabled={loading}
                  onClick={() => void enter()}
                >
                  {loading ? (
                    <span className="spinner" />
                  ) : (
                    <Icon name="dice" size={24} />
                  )}
                  {loading
                    ? t(
                        "Préparation du salon…",
                        "Preparing the lobby…",
                        "Đang tạo phòng…",
                      )
                    : t("Jouer", "Play", "Chơi")}
                  <Icon name="arrow" />
                </ActionButton>
                <div className="join-form">
                  <label htmlFor="room-code">
                    {t(
                      "Vous avez un code ?",
                      "Have a room code?",
                      "Bạn có mã phòng?",
                    )}
                  </label>
                  <div>
                    <input
                      id="room-code"
                      className="code-input"
                      type={streamer ? "password" : "text"}
                      value={joinCode}
                      maxLength={6}
                      placeholder={streamer ? "••••••" : "ABCD23"}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      onChange={(event) =>
                        setJoinCode(event.target.value.toUpperCase())
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") void enter("join");
                      }}
                    />
                    <ActionButton
                      type="button"
                      className="button ink"
                      disabled={loading}
                      onClick={() => void enter("join")}
                    >
                      {t("Rejoindre", "Join", "Tham gia")}
                      <Icon name="arrow" size={18} />
                    </ActionButton>
                    <ActionButton
                      type="button"
                      className="button secondary join-spectate"
                      disabled={loading}
                      onClick={() => void enter("spectate")}
                    >
                      <Icon name="eye" size={18} />
                      {t("Observer", "Watch", "Vào xem")}
                    </ActionButton>
                  </div>
                </div>
                {formError && (
                  <p className="error-message" role="alert">
                    {formError}
                  </p>
                )}
              </div>
            </div>
          )}
          <div className="welcome-world">
            <div className="welcome-board-preview">
              <SceneBoundary
                onError={() => setPreviewZoomAvailable(false)}
                fallback={
                  <BoardFallback
                    state={null}
                    config={previewConfig}
                    onSelect={setSelected}
                  />
                }
              >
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
                  <BoardScene
                    state={null}
                    config={previewConfig}
                    selected={null}
                    onSelect={setSelected}
                    preview
                    zoom={zoom}
                    viewResetKey={viewResetKey}
                    viewLocked={viewLocked}
                    onWebGlAvailableChange={setPreviewZoomAvailable}
                    lowGraphics={lowGraphics}
                  />
                </Suspense>
              </SceneBoundary>
            </div>
            {invitationCode === null && (
              <div className="welcome-quick-settings">
                <span className="welcome-setup-title">
                  {t("Réglages rapides", "Quick settings", "Cài đặt nhanh")}
                </span>
                <QuickSettings config={config} onChange={setConfig} />
              </div>
            )}
          </div>
        </section>
      ) : !game ? (
        <section className="room-lobby">
          <div className="room-lobby-main">
            <span className="travel-stamp">
              <Icon name="people" size={17} />
              {t("Salle de jeu", "Game room", "Phòng chơi")}
            </span>
            <h1>{t("Joueurs", "Players", "Người chơi")}</h1>
            <p className="welcome-intro">
              {t(
                "De 2 à 4 joueurs. Vos amis prennent la place d’un bot en entrant ce code ; un joueur assis à côté de vous peut jouer sur ce PC.",
                "2 to 4 players. Friends take a bot’s seat by entering this code; someone next to you can play on this PC.",
                "2 đến 4 người. Bạn bè nhập mã này để thay máy. Người ngồi cạnh có thể chơi chung máy tính.",
              )}
            </p>
            <div className="room-code-block">
              <div>
                <span>{t("Code de la salle", "Room code", "Mã phòng")}</span>
                <strong>
                  {streamer
                    ? t("Code masqué", "Code hidden", "Đã ẩn mã")
                    : credentials.roomCode}
                </strong>
              </div>
              <button
                type="button"
                className="button secondary"
                onClick={() => void copyRoom()}
              >
                <Icon name={copied ? "check" : "copy"} />
                {copied
                  ? t("Lien copié", "Link copied", "Đã sao chép liên kết")
                  : t("Copier l’invitation", "Copy invite", "Sao chép lời mời")}
              </button>
            </div>
            <LobbySeats
              lobby={room.lobby}
              you={you}
              leader={leader}
              disabled={roomOffline}
              pending={room.pending}
              faceUrls={faceUrls}
              onCustomizeSeat={(seat) => setCustomizerSeat(seat)}
              onAddBot={room.addBot}
              onRemoveBot={room.removeBot}
              onBotDifficulty={room.botDifficulty}
              onAddLocal={room.addLocal}
              onRemoveLocal={room.removeLocal}
              onTransferHost={room.transferHost}
              onKick={room.kick}
            />
            <WaitingRoom
              lobby={room.lobby}
              leader={leader}
              disabled={roomOffline}
              onAdmit={room.admit}
              onDeny={room.deny}
              onReplaceBot={room.replaceBot}
            />
            {leader && (
              <RoomLock
                locked={room.lobby?.locked ?? false}
                pending={room.pending}
                disabled={roomOffline}
                onChange={room.lock}
              />
            )}
            {leader && (
              <>
                <p className="lobby-count" role="status">
                  {seated < ECONOMY.minimumPlayers
                    ? t(
                        "Il faut au moins 2 joueurs : ajoutez un bot ou invitez un ami.",
                        "At least 2 players are needed: add a bot or invite a friend.",
                        "Cần ít nhất 2 người. Hãy thêm máy hoặc mời bạn bè.",
                      )
                    : seated < ECONOMY.maximumPlayers
                      ? t(
                          `Partie à ${seated} joueurs. Les places libres resteront vides.`,
                          `${seated}-player game. Open seats will stay empty.`,
                          `Ván ${seated} người. Ghế trống sẽ được giữ nguyên.`,
                        )
                      : t(
                          "Partie à 4 joueurs.",
                          "4-player game.",
                          "Ván 4 người.",
                        )}
                </p>
                <ActionButton
                  type="button"
                  className="button primary welcome-play"
                  disabledReason={
                    starting
                      ? undefined
                      : roomOffline
                        ? t(
                            "Reconnectez-vous au serveur avant de démarrer.",
                            "Reconnect to the server before starting.",
                            "Kết nối lại trước khi bắt đầu.",
                          )
                        : settingsDirty
                          ? t(
                              "Les réglages s’enregistrent à la fermeture de leur fenêtre.",
                              "Settings save when their window closes.",
                              "Cài đặt được lưu khi đóng cửa sổ.",
                            )
                          : t(
                              "Ajoutez un bot ou invitez un ami : il faut au moins 2 joueurs.",
                              "Add a bot or invite a friend: at least 2 players are needed.",
                              "Thêm máy hoặc mời bạn bè để có ít nhất 2 người.",
                            )
                  }
                  disabled={
                    roomOffline ||
                    starting ||
                    settingsDirty ||
                    seated < ECONOMY.minimumPlayers
                  }
                  onClick={() => room.start(false)}
                >
                  <Icon name="dice" />
                  {starting
                    ? t(
                        "Le plateau se prépare…",
                        "Preparing board…",
                        "Đang chuẩn bị bàn cờ…",
                      )
                    : t("Démarrer la partie", "Start game", "Bắt đầu")}
                  <Icon name="arrow" />
                </ActionButton>
              </>
            )}
            {!leader && you !== null && (
              <p className="waiting-host">
                <span className="spinner" />
                {t(
                  `En attente du démarrage par ${leaderName ?? "le chef de salle"}.`,
                  `Waiting for ${leaderName ?? "the room leader"} to start.`,
                  `Đợi ${leaderName ?? "the room leader"} bắt đầu.`,
                )}
              </p>
            )}
            {you === null && room.you && (
              <WaitingNotice lobby={room.lobby} member={room.you.member} />
            )}
            <button
              type="button"
              className="settings-trigger"
              aria-haspopup="dialog"
              aria-expanded={homeSettingsTab === "rules"}
              onClick={() => setHomeSettingsTab("rules")}
            >
              <Icon name="sliders" size={21} />
              <span className="settings-trigger-title">
                {t("Règles de la partie", "Game rules", "Luật chơi")}
              </span>
              <span className="settings-trigger-hint">
                {leader
                  ? t("Personnaliser", "Customize", "Tùy chỉnh")
                  : t("Consulter", "View", "Xem")}
              </span>
              <Icon name="arrow" size={17} />
            </button>
          </div>
          <div className="room-preview">
            <SceneBoundary
              onError={() => setPreviewZoomAvailable(false)}
              fallback={
                <BoardFallback
                  state={null}
                  config={previewConfig}
                  onSelect={setSelected}
                />
              }
            >
              <Suspense
                fallback={
                  <div className="scene-loading">
                    {t(
                      "Préparation du plateau…",
                      "Preparing board…",
                      "Đang chuẩn bị bàn cờ…",
                    )}
                  </div>
                }
              >
                <BoardScene
                  state={null}
                  config={previewConfig}
                  selected={null}
                  onSelect={setSelected}
                  preview
                  zoom={zoom}
                  viewResetKey={viewResetKey}
                  viewLocked={viewLocked}
                  onWebGlAvailableChange={setPreviewZoomAvailable}
                  lowGraphics={lowGraphics}
                  appearances={roomAppearances}
                  faceUrls={faceUrls}
                />
              </Suspense>
            </SceneBoundary>
          </div>
        </section>
      ) : (
        <Suspense
          fallback={
            <div className="scene-loading">
              <span className="spinner" />
            </div>
          }
        >
          <MatchView
            game={game}
            credentials={credentials}
            room={room}
            config={config}
            selected={selected ?? activePosition ?? null}
            onSelect={setSelected}
            viewResetKey={viewResetKey}
            onViewReset={resetBoardView}
            streamer={streamer}
            onStreamerChange={changeStreamer}
            copied={copied}
            copyRoom={copyRoom}
            onLeave={() => void leave()}
            onHelp={() => setHelpOpen(true)}
            debug={debug}
            cloudflarePing={cloudflarePing}
            appearances={roomAppearances}
            faceUrls={faceUrls}
          />
        </Suspense>
      )}
      {room.reactions.map((event) => (
        <ReactionFlight
          key={event.id}
          event={event}
          reduced={reducedMotion}
          finish={room.finishReaction}
        />
      ))}
      {credentials &&
        (room.you?.seat != null ||
          (room.you?.spectator === true &&
            room.lobby?.waiting.some(
              (member) => member.id === room.you?.member && member.approved,
            ) === true)) && (
          <Suspense fallback={null}>
            <RoomChat
              key={credentials.roomCode}
              lines={room.chat}
              online={room.connection === "online" && !room.leaving}
              limited={room.chatLimited}
              send={room.sendChat}
              inGame={Boolean(isGame)}
            />
          </Suspense>
        )}
      {credentials && !game && (
        <div className="lobby-connection" role="status">
          <span className="connection-dot" data-state={room.connection} />
          {room.connection === "online"
            ? t("Salle connectée", "Room connected", "Đã kết nối phòng")
            : t(
                "Connexion à votre salle…",
                "Connecting to your room…",
                "Đang kết nối phòng…",
              )}
        </div>
      )}
      {room.error && (
        <div className="network-error" role="alert">
          <span>{room.error}</span>
          {room.connection !== "online" && (
            <ActionButton
              type="button"
              className="text-button"
              onClick={room.reconnect}
              disabled={room.leaving}
              disabledReason={t(
                "Vous quittez la salle. Veuillez patienter.",
                "You are leaving the room. Please wait.",
                "Đang rời phòng. Vui lòng đợi.",
              )}
            >
              {t("Reconnecter", "Reconnect", "Kết nối lại")}
            </ActionButton>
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
      {helpOpen && (
        <Suspense fallback={null}>
          <HelpDialog
            onClose={() => setHelpOpen(false)}
            mode={config.randomnessMode}
            config={game?.config ?? previewConfig}
          />
        </Suspense>
      )}
      {!isGame && homeSettingsTab !== null && (
        <PauseMenu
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
      {!isGame && customizerSeat !== null && (
        <Suspense fallback={null}>
          <CharacterCustomizer
            seat={customizerSeat}
            initialAppearance={customizerRoomSeat?.appearance}
            initialFaceSrc={
              credentials ? (faceUrls[customizerSeat] ?? null) : undefined
            }
            playerName={customizerRoomSeat?.name}
            onClose={() => setCustomizerSeat(null)}
            onCommit={handleCustomizerCommit}
          />
        </Suspense>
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
