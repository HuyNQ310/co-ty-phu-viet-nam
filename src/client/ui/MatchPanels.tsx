import type { CSSProperties } from "react";
import type { SeatAppearance } from "../../shared/character.js";
import type {
  PlayerState,
  PublicState,
  Seat,
  WinKind,
} from "../../shared/engine/index.js";
import type {
  RandomnessStatus,
  RoomConfig,
} from "../../shared/protocol/index.js";
import { translate as t } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import { money, PLAYER_COLORS } from "./board-display.js";
import Icon from "./Icon.js";
import { PlayerAvatar, ReturnToLobby } from "./RoomPeople.js";

function victoryReason(kind: WinKind) {
  const reasons: Record<WinKind, string> = {
    "last-standing": t(
      "Tous les autres joueurs ont fait faillite.",
      "All other players went bankrupt.",
      "Tất cả đối thủ đã phá sản.",
    ),
    "triple-monopoly": t(
      "Trois collections complètes.",
      "Three complete city groups.",
      "Hoàn thành ba nhóm thành phố.",
    ),
    "line-monopoly": t(
      "Une ligne entière du plateau à votre nom.",
      "You own every property on one side of the board.",
      "Bạn sở hữu toàn bộ một cạnh bàn cờ.",
    ),
    "resort-monopoly": t(
      "Toutes les destinations de vacances réunies.",
      "You own all four beaches.",
      "Bạn sở hữu cả bốn bãi biển.",
    ),
    "round-limit": t(
      "La plus grande fortune à la fin des manches.",
      "Highest net worth at the round limit.",
      "Tài sản cao nhất khi hết số vòng.",
    ),
    "time-limit": t(
      "La plus grande fortune à la fin du temps imparti.",
      "Highest net worth when time runs out.",
      "Tài sản cao nhất khi hết giờ.",
    ),
  };
  return reasons[kind];
}

export function MatchResults({
  players,
  result,
  leader,
  leaderName,
  disabled,
  onLobby,
  onLeave,
  onJournal,
  leaving,
  appearances,
  faceUrls,
}: {
  players: readonly PlayerState[];
  result: NonNullable<PublicState["result"]>;
  /** Only the room leader brings everyone back for another game. */
  leader: boolean;
  leaderName: string | undefined;
  disabled: boolean;
  onLobby: () => void;
  onLeave: () => void;
  onJournal: (button: HTMLButtonElement) => void;
  leaving: boolean;
  appearances?: Partial<Record<Seat, SeatAppearance>>;
  faceUrls?: Partial<Record<Seat, string | null>>;
}) {
  const winner = players.find((player) => player.seat === result.winner);
  const winnerWealth =
    result.standings.find((standing) => standing.seat === result.winner)
      ?.netWorth ?? 0;
  return (
    <>
      <div
        className="winner-portrait"
        style={
          { "--player-color": PLAYER_COLORS[result.winner] } as CSSProperties
        }
      >
        <PlayerAvatar
          seat={result.winner}
          appearance={appearances?.[result.winner]}
          faceSrc={faceUrls?.[result.winner] ?? null}
        />
        <span className="winner-trophy" aria-hidden="true">
          <Icon name="trophy" size={31} />
        </span>
      </div>
      <p className="victory-call">
        {t("Victoire !", "Victory!", "Chiến thắng!")}
      </p>
      <h2 id="winner-heading">
        {winner?.name}
        <span>
          {t("remporte la partie", "wins the game", "đã thắng ván này")}
        </span>
      </h2>
      <p className="victory-reason">{victoryReason(result.kind)}</p>
      <div className="winner-wealth">
        <span>
          {t("Fortune finale", "Final net worth", "Tổng tài sản cuối ván")}
        </span>
        <strong>{money(winnerWealth)}</strong>
      </div>
      <div className="standings-label">
        <span>{t("Classement final", "Final standings", "Bảng xếp hạng")}</span>
        <span>
          {t(
            "Argent + propriétés",
            "Cash + properties",
            "Tiền mặt + bất động sản",
          )}
        </span>
      </div>
      <ol className="standings">
        {result.standings.map((standing, index) => (
          <li
            key={standing.seat}
            data-winner={standing.seat === result.winner}
            style={
              {
                "--player-color": PLAYER_COLORS[standing.seat],
              } as CSSProperties
            }
          >
            <span className="standing-rank">{index + 1}</span>
            <span className="standing-color" aria-hidden="true" />
            <b>
              {players.find((player) => player.seat === standing.seat)?.name}
            </b>
            <strong>{money(standing.netWorth)}</strong>
          </li>
        ))}
      </ol>
      {leader ? (
        <ReturnToLobby
          finished
          disabled={disabled || leaving}
          onConfirm={onLobby}
        />
      ) : (
        <p className="results-leader-note">
          {t(
            `${leaderName ?? "Le chef de salle"} peut ramener tout le monde au salon pour une autre partie.`,
            `${leaderName ?? "The room leader"} can bring everyone back to the lobby for another game.`,
            `${leaderName ?? "The room leader"} có thể đưa mọi người về phòng chờ để chơi ván mới.`,
          )}
        </p>
      )}
      <ActionButton
        type="button"
        className="button secondary"
        onClick={onLeave}
        disabled={leaving}
        disabledReason={t(
          "Vous quittez la salle. Veuillez patienter.",
          "You are leaving the room. Please wait.",
          "Đang rời phòng. Vui lòng đợi.",
        )}
      >
        {t("Quitter la salle", "Leave the room", "Rời phòng")}
      </ActionButton>
      <button
        type="button"
        className="text-button"
        onClick={(event) => onJournal(event.currentTarget)}
      >
        {t("Voir le journal de la partie", "View game log", "Xem nhật ký")}
        <Icon name="journal" size={16} />
      </button>
    </>
  );
}

export function RandomnessPanel({
  value,
  mode,
  onHelp,
  expanded = false,
}: {
  value: RandomnessStatus | null;
  mode: RoomConfig["randomnessMode"];
  onHelp: () => void;
  expanded?: boolean;
}) {
  const proof = value?.proof;
  const commitment = value?.commitment ?? proof;
  function downloadProof() {
    if (!proof) return;
    const href = URL.createObjectURL(
      new Blob([JSON.stringify(proof, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = href;
    link.download = `polytour-dice-${proof.round ?? "crypto"}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  if (mode === "secure") {
    return (
      <details className="proof-panel" open={expanded}>
        <summary>
          <span className="proof-indicator" />
          {t(
            "Dés cryptographiques serveur",
            "Server-generated dice",
            "Xúc xắc do máy chủ tạo",
          )}
          <span>↗</span>
        </summary>
        <div className="proof-body">
          {proof ? (
            <p className="proof-result">
              {t(
                `Dernier lancer : ${proof.dice[0]} + ${proof.dice[1]}`,
                `Last roll: ${proof.dice[0]} + ${proof.dice[1]}`,
                `Lần gieo cuối · ${proof.dice[0]} + ${proof.dice[1]}`,
              )}
            </p>
          ) : (
            <p>
              {t(
                "Aucun lancer pour le moment.",
                "No rolls yet.",
                "Chưa gieo xúc xắc.",
              )}
            </p>
          )}
          <button type="button" className="text-button" onClick={onHelp}>
            {t(
              "Comment fonctionnent les dés ?",
              "How are the dice rolled?",
              "Xúc xắc hoạt động ra sao?",
            )}
          </button>
        </div>
      </details>
    );
  }
  return (
    <details className="proof-panel" open={expanded}>
      <summary>
        <span
          className={`proof-indicator ${proof?.verified ? "verified" : ""}`}
        />
        {proof?.verified
          ? t(
              "Dernier lancer vérifié",
              "Last roll verified",
              "Đã xác minh lần gieo cuối",
            )
          : t(
              "Dés vérifiables · drand",
              "Verifiable dice · drand",
              "Xúc xắc có thể xác minh · drand",
            )}
        <span>↗</span>
      </summary>
      <div className="proof-body">
        <p>
          {t(
            "Un signal public futur est choisi avant de connaître son résultat. Le serveur vérifie sa signature, puis transforme les octets en deux dés sans biais de modulo.",
            "A future public beacon round is chosen before its result is known. The server verifies the signature and derives two dice without modulo bias.",
            "Máy chủ chọn trước một vòng phát số công khai, xác minh chữ ký rồi tạo hai kết quả xúc xắc không thiên lệch.",
          )}
        </p>
        {commitment && (
          <dl>
            <div>
              <dt>{t("Tour fixé", "Committed round", "Vòng đã cam kết")}</dt>
              <dd>
                {commitment.round ??
                  t(
                    "Crypto serveur",
                    "Server randomness",
                    "Số ngẫu nhiên từ máy chủ",
                  )}
              </dd>
            </div>
            <div>
              <dt>{t("Contexte", "Context", "Bối cảnh")}</dt>
              <dd className="proof-value">{commitment.context}</dd>
            </div>
          </dl>
        )}
        {proof && (
          <>
            <p className="proof-result">
              {t(
                `Dés : ${proof.dice[0]} + ${proof.dice[1]}`,
                `Dice: ${proof.dice[0]} + ${proof.dice[1]}`,
                `Xúc xắc · ${proof.dice[0]} + ${proof.dice[1]}`,
              )}{" "}
              ·{" "}
              {proof.verified
                ? t(
                    "Signature vérifiée par le serveur",
                    "Signature verified by the server",
                    "Máy chủ đã xác minh chữ ký.",
                  )
                : t(
                    "Source cryptographique serveur",
                    "Server cryptographic source",
                    "Nguồn mật mã máy chủ",
                  )}
            </p>
            {proof.randomness && (
              <label>
                {t(
                  "Aléa public",
                  "Public randomness",
                  "Số ngẫu nhiên công khai",
                )}
                <input
                  readOnly
                  value={proof.randomness}
                  aria-label={t(
                    "Aléa public drand",
                    "Public drand randomness",
                    "Nguồn drand công khai",
                  )}
                />
              </label>
            )}
            {proof.signature && (
              <label>
                Signature
                <input
                  readOnly
                  value={proof.signature}
                  aria-label={t(
                    "Signature du signal drand",
                    "drand beacon signature",
                    "Chữ ký drand",
                  )}
                />
              </label>
            )}
            <button
              type="button"
              className="text-button"
              onClick={() =>
                void navigator.clipboard.writeText(
                  JSON.stringify(proof, null, 2),
                )
              }
            >
              {t("Copier la preuve", "Copy proof", "Sao chép bằng chứng")}
              <Icon name="copy" size={15} />
            </button>
            <button
              type="button"
              className="text-button proof-download"
              onClick={downloadProof}
            >
              {t(
                "Télécharger la preuve ↓",
                "Download proof ↓",
                "Tải bằng chứng ↓",
              )}
            </button>
          </>
        )}
        {!commitment && (
          <p className="field-note">
            {t(
              "La preuve apparaîtra après le premier lancer.",
              "The proof appears after the first roll.",
              "Bằng chứng sẽ hiện sau lần gieo đầu tiên.",
            )}
          </p>
        )}
        <a
          href="https://docs.drand.love/developer/clients/"
          target="_blank"
          rel="noreferrer"
        >
          {t("Comprendre drand ↗", "About drand ↗", "Về drand ↗")}
        </a>
      </div>
    </details>
  );
}
