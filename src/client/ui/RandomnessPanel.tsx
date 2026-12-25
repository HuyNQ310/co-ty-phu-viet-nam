import type { PublicState } from "../../shared/engine/index.js";
import type {
  RandomnessStatus,
  RoomConfig,
} from "../../shared/protocol/index.js";
import { translate as t } from "../i18n.js";
import DiceFaces from "./DiceFaces.js";
import Icon from "./Icon.js";
import "./RandomnessPanel.css";

/** Dice proof and cryptographic source summary inside the tool drawer.
 *  Adapted from Polytour (Apache-2.0); see NOTICE. */
export default function RandomnessPanel({
  value,
  mode,
  lastRoll,
  onHelp,
}: {
  value: RandomnessStatus | null;
  mode: RoomConfig["randomnessMode"];
  /** The roll the board shows, for a screen that joined after it. */
  lastRoll: PublicState["lastRoll"];
  onHelp: () => void;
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
    link.download = `dice-proof-${proof.round ?? "crypto"}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  if (mode === "secure") {
    const dice = proof?.dice ?? lastRoll?.dice;
    return (
      <div className="proof-panel">
        {dice ? (
          <>
            <DiceFaces dice={dice} seat={lastRoll?.seat} />
            <p className="proof-result">
              {t(
                `Dernier lancer : ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}`,
                `Last roll: ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}`,
                `Lần gieo cuối · ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}`,
              )}
            </p>
          </>
        ) : (
          <p className="proof-result">
            {t(
              "Aucun lancer pour le moment.",
              "No rolls yet.",
              "Chưa gieo xúc xắc.",
            )}
          </p>
        )}
        <button type="button" className="text-button" onClick={onHelp}>
          <Icon name="book" size={20} />
          {t(
            "Comment fonctionnent les dés ?",
            "How are the dice rolled?",
            "Xúc xắc hoạt động ra sao?",
          )}
        </button>
      </div>
    );
  }
  return (
    <div className="proof-panel" data-mode="drand">
      {proof && <DiceFaces dice={proof.dice} />}
      <p className="proof-status" data-verified={proof?.verified === true}>
        <Icon name={proof?.verified ? "check" : "shield"} size={20} />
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
      </p>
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
                  "Máy chủ đã xác minh chữ ký",
                )
              : t(
                  "Source cryptographique serveur",
                  "Server cryptographic source",
                  "Nguồn mật mã máy chủ",
                )}
          </p>
          {proof.randomness && (
            <label>
              {t("Aléa public", "Public randomness", "Số ngẫu nhiên công khai")}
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
          <div className="proof-tools">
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
              <Icon name="copy" size={18} />
            </button>
            <button
              type="button"
              className="text-button"
              onClick={downloadProof}
            >
              {t("Télécharger la preuve", "Download proof", "Tải bằng chứng")}
            </button>
          </div>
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
        {t("Comprendre drand", "About drand", "Về drand")}
      </a>
    </div>
  );
}
