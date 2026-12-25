import { useEffect, useRef } from "react";
import {
  type ChanceCard,
  chanceDeck,
  type GameConfig,
} from "../../shared/engine/index.js";
import type { RoomConfig } from "../../shared/protocol/index.js";
import { useLocale } from "../i18n.js";
import CardArt from "./CardArt.js";
import DiceExplanation from "./DiceExplanation.js";
import { buildHelpSections } from "./help-sections.js";
import Icon from "./Icon.js";
import LuckCardHelp from "./LuckCardHelp.js";
import "./HelpDialog.css";

const SECTION_CARDS: Record<string, ChanceCard> = {
  "boards-dice": "Roll Again",
  "buy-build-bank": "Contractor",
  "reserve-selling": "Forced Sale",
  winning: "Stadium Call",
  skills: "Shield",
  "events-vietnam": "Lantern Festival",
  disasters: "Earthquake",
  wanted: "Parking Fine",
  taixiu: "Lucky Envelope",
  "auctions-settings": "City Auction",
  "pranks-spectators-lobby": "Gift",
  wardrobe: "Patron",
};

/** A rule's picture: the painted subject of a matching card. */
function RuleArt({ card }: { card: ChanceCard }) {
  return (
    <span className="rule-art" aria-hidden="true">
      <CardArt className="rule-art-svg" card={card} />
    </span>
  );
}

export default function HelpDialog({
  open,
  onClose,
  mode,
  config,
}: {
  open: boolean;
  onClose: () => void;
  mode: RoomConfig["randomnessMode"];
  config: GameConfig;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  const deckCount = new Set(chanceDeck(config)).size;
  const sections = buildHelpSections(config);

  return (
    <dialog
      ref={dialog}
      className="help-dialog"
      aria-labelledby="help-heading"
      onCancel={onClose}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
    >
      <header className="help-top toy-plate">
        <div>
          <h2 id="help-heading" className="stroked">
            {t("Comment jouer", "How to play", "Cách chơi")}
          </h2>
          <p>
            {t(
              "Cờ Tỷ Phú se joue de 2 à 8 joueurs, avec des amis, sur le même écran ou avec des bots.",
              "Cờ Tỷ Phú supports 2 to 8 players, with friends, on the same screen, or with bots.",
              "Cờ Tỷ Phú hỗ trợ 2 đến 8 người chơi, cùng bạn bè, trên cùng màn hình hoặc với máy.",
            )}
          </p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Fermer les règles", "Close rules", "Đóng luật chơi")}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="help-body">
        <div className="help-pages">
          <div className="help-rules">
            <button
              type="button"
              className="text-button help-card-shortcut"
              onClick={() =>
                dialog.current
                  ?.querySelector<HTMLElement>(".help-cards h3")
                  ?.focus()
              }
            >
              {t(
                `Voir les ${deckCount} cartes Surprise`,
                `View all ${deckCount} luck cards`,
                `Xem cả ${deckCount} thẻ cơ hội`,
              )}
              <Icon name="arrow" size={15} />
            </button>
            <ol className="rules-list">
              {sections.map((section) => (
                <li key={section.id} data-section={section.id}>
                  <RuleArt card={SECTION_CARDS[section.id] ?? "Windfall"} />
                  <b>{section.title}</b>
                  {section.summary && <span>{section.summary}</span>}
                  {section.items && (
                    <ul className="help-bullets">
                      {section.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
            <p className="help-note">
              {t(
                "La baleine céleste et les décors du village sont purement décoratifs.",
                "The orbiting space whale and village scenery are purely decorative.",
                "Cá voi không gian và cảnh làng xung quanh bàn cờ chỉ để ngắm, không ảnh hưởng luật chơi.",
              )}
            </p>
            <section className="help-dice" aria-labelledby="help-dice-heading">
              <h3 id="help-dice-heading">
                {t(
                  "Le tirage des dés",
                  "How dice are rolled",
                  "Cách gieo xúc xắc",
                )}
              </h3>
              {mode === "secure" ? (
                <DiceExplanation />
              ) : (
                <p>
                  {t(
                    "Cette ancienne salle conserve ses dés drand : chaque lancer attend un signal public et sa signature vérifiée.",
                    "This older room keeps its drand dice: each roll waits for a public beacon and a verified signature.",
                    "Phòng cũ dùng drand. Mỗi lần gieo cần đợi tín hiệu công khai và xác minh chữ ký.",
                  )}
                </p>
              )}
            </section>
          </div>
          {open && <LuckCardHelp config={config} />}
        </div>
      </div>
      <footer className="help-footer">
        <button type="button" className="button primary" onClick={onClose}>
          {t("C’est parti", "Got it", "Đã hiểu")}
          <Icon name="arrow" />
        </button>
      </footer>
    </dialog>
  );
}
