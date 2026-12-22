import { useEffect, useRef, useState } from "react";
import { type ChatLine, ChatTextSchema } from "../../shared/protocol/index.js";
import { translate as t } from "../i18n.js";
import "./RoomChat.css";

export function RoomChat({
  lines,
  online,
  limited,
  send,
  inGame,
  audienceHidden = false,
  onToggleAudience,
}: {
  lines: ChatLine[];
  online: boolean;
  limited: boolean;
  send: (text: string) => void;
  inGame: boolean;
  /** Viewers' lines can be hidden on this device only. */
  audienceHidden?: boolean;
  onToggleAudience?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(
    () => window.matchMedia("(max-width: 1050px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1050px)");
    function resize() {
      setCompact(media.matches);
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const [draft, setDraft] = useState("");
  const [seen, setSeen] = useState<string>();
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const last = lines.at(-1)?.id;
  const unread = lines
    .slice(lines.findIndex((l) => l.id === seen) + 1)
    .filter((l) => !l.mine).length;
  useEffect(() => {
    if (open) {
      input.current?.focus();
    }
  }, [open]);
  useEffect(() => {
    if (open && log.current) {
      log.current.scrollTop = log.current.scrollHeight;
      setSeen(last);
    }
  }, [last, open]);
  const title = t("Discussion", "Room chat", "Chat trong phòng");
  const parsed = ChatTextSchema.safeParse(draft);
  const disabled = !online || limited;
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function submit(
    text: string,
    focusInput = !inGame || document.activeElement === input.current,
  ) {
    if (disabled) return;
    send(text);
    if (focusInput) input.current?.focus();
  }
  const composer = (
    <>
      <div className="chat-quick">
        {["👋", "😂", "👏", "😱", "❤️", "🍀"].map((emoji) => (
          <button
            key={emoji}
            disabled={disabled}
            type="button"
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => submit(emoji)}
          >
            {emoji}
          </button>
        ))}
        {onToggleAudience && (
          <button
            type="button"
            aria-pressed={audienceHidden}
            onClick={onToggleAudience}
          >
            {audienceHidden
              ? t("Spectateurs : masqués", "Viewers: hidden", "Khán giả: ẩn")
              : t("Spectateurs : visibles", "Viewers: shown", "Khán giả: hiện")}
          </button>
        )}
      </div>
      {disabled && (
        <small role="status">
          {!online
            ? t("Reconnexion…", "Reconnecting…", "Đang kết nối lại…")
            : t(
                "Un instant…",
                "Please wait a moment.",
                "Bạn gửi hơi nhanh, chờ vài giây nhé.",
              )}
        </small>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (parsed.success && !disabled) {
            submit(parsed.data, true);
            setDraft("");
          }
        }}
      >
        <input
          ref={input}
          autoComplete="off"
          maxLength={240}
          placeholder={t("Votre message…", "Message…", "Nhập tin nhắn…")}
          aria-label={t("Message", "Message", "Tin nhắn")}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              if (inGame && !compact) e.currentTarget.blur();
              else close();
            }
          }}
        />
        <button disabled={disabled || !parsed.success} type="submit">
          {t("Envoyer", "Send", "Gửi")}
        </button>
      </form>
    </>
  );
  if (inGame && !compact)
    return (
      <aside className="room-chat" data-game="true" aria-label={title}>
        {composer}
      </aside>
    );
  return (
    <aside className="room-chat" data-compact-game={inGame} aria-label={title}>
      {open && (
        <section id="room-chat-panel">
          <header>
            <strong>{title}</strong>
            <button
              type="button"
              aria-label={t("Fermer", "Close chat", "Đóng chat")}
              onClick={close}
            >
              ×
            </button>
          </header>
          <div role="log" aria-live="polite" ref={log} className="chat-log">
            {!lines.length && (
              <p>
                {t(
                  "Dites bonjour aux joueurs !",
                  "Say hello to the other players!",
                  "Chào cả phòng một câu nhé!",
                )}
              </p>
            )}
            {lines
              .filter((l) => !(audienceHidden && l.spectator))
              .map((l) => (
                <div key={l.id} data-mine={l.mine} className="chat-line">
                  <b>
                    <bdi>{l.name}</bdi>
                  </b>
                  {l.spectator && (
                    <em className="chat-badge">
                      {t("Spectateur", "Viewer", "Khán giả")}
                    </em>
                  )}
                  <span dir="auto">{l.text}</span>
                </div>
              ))}
          </div>
          {composer}
        </section>
      )}
      <button
        type="button"
        className="chat-trigger"
        aria-expanded={open}
        aria-controls={open ? "room-chat-panel" : undefined}
        ref={trigger}
        onClick={() => setOpen(!open)}
        aria-label={title}
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path d="M7 18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-5 4z" />
          <path d="M6 10h2m3 0h2m3 0h2" />
        </svg>
        Chat{!open && unread > 0 && <b>{unread}</b>}
      </button>
    </aside>
  );
}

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
