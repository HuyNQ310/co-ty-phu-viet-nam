import { useEffect, useRef } from "react";
import {
  CHANCE_AMOUNTS,
  ECONOMY,
  ruleEconomy,
} from "../../shared/board/index.js";
import {
  BANK_TERMS,
  chanceDeck,
  economyRule,
  type GameConfig,
} from "../../shared/engine/index.js";
import type { RoomConfig } from "../../shared/protocol/index.js";
import { isVietnamBoard, translate as t } from "../i18n.js";
import { money } from "./board-display.js";
import DiceExplanation from "./DiceExplanation.js";
import Icon from "./Icon.js";
import LuckCardHelp from "./LuckCardHelp.js";

export default function HelpDialog({
  onClose,
  mode,
  config,
}: {
  onClose: () => void;
  mode: RoomConfig["randomnessMode"];
  config: GameConfig;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const vietnam = isVietnamBoard();
  const eco = ruleEconomy(economyRule(config));
  const cardsCount = new Set(chanceDeck(config)).size;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="help-dialog"
      aria-labelledby="help-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="help-top">
        <h2 id="help-heading">
          {t("Comment jouer", "How to play", "Cách chơi")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Fermer les règles", "Close rules", "Đóng luật chơi")}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <p>
        {t(
          "Une partie de 2 à 4 joueurs, avec des amis ou des bots.",
          "Two to four players, with friends or bots.",
          "2 đến 4 người, chơi với bạn bè hoặc máy.",
        )}
      </p>
      <button
        type="button"
        className="text-button help-card-shortcut"
        onClick={() =>
          dialog.current?.querySelector<HTMLElement>(".help-cards h3")?.focus()
        }
      >
        {t(
          `Voir les ${cardsCount} cartes Surprise`,
          `View all ${cardsCount} luck cards`,
          `Xem cả ${cardsCount} thẻ cơ hội`,
        )}
        <Icon name="arrow" size={15} />
      </button>
      <ol className="rules-list">
        <li>
          <b>{t("Lancez et voyagez", "Roll and move", "Gieo và di chuyển")}</b>
          <span>
            {t(
              "Deux dés vous déplacent. Maintenez le bouton Lancer sur ordinateur ou tactile pour doser la puissance du jet. Un double vous offre un nouveau lancer si cette option est activée ; trois doubles vous envoient sur l’île.",
              "Move using two dice. Hold the Roll button to charge roll power, or tap for a quick throw. Doubles grant another roll when enabled; three doubles send you to the island.",
              vietnam
                ? "Gieo hai xúc xắc để di chuyển. Nhấn giữ nút Gieo để tụ lực ném hoặc chạm nhanh. Nếu luật cho phép, gieo đôi được thêm lượt; ba lần đôi liên tiếp phải vào Nhà tù Hỏa Lò."
                : "Gieo hai xúc xắc để di chuyển. Nhấn giữ nút Gieo để tụ lực ném hoặc chạm nhanh. Nếu luật cho phép, gieo đôi được thêm lượt; ba lần đôi liên tiếp sẽ đưa bạn ra đảo.",
            )}
          </span>
        </li>
        <li>
          <b>
            {t("Achetez et construisez", "Buy and build", "Mua và xây dựng")}
          </b>
          <span>
            {t(
              "Choisissez un terrain ou un bâtiment. Vos visiteurs paient le loyer ; les collections de villes, les festivals et le championnat l’augmentent.",
              "Choose land or a building. Other players pay rent when they land there; complete city groups, festivals and the championship increase the rent.",
              vietnam
                ? "Mua đất hoặc xây nhà. Đối thủ dừng ở đó phải trả tiền thuê. Sở hữu trọn nhóm, lễ hội và Concert giúp tăng tiền thuê."
                : "Mua đất hoặc xây nhà. Đối thủ dừng ở đó phải trả tiền thuê. Sở hữu trọn nhóm, lễ hội và giải đấu giúp tăng tiền thuê.",
            )}
          </span>
        </li>
        <li>
          <b>
            {t("Gardez une réserve", "Keep cash in reserve", "Dự trữ tiền mặt")}
          </b>
          <span>
            {t(
              `Un rachat (x${ECONOMY.buyoutMultiplier}) peut renverser la partie. Vendez des propriétés si vous devez payer plus que votre trésorerie.`,
              `A buyout (${ECONOMY.buyoutMultiplier}x) can change ownership. Sell properties if a payment exceeds your cash.`,
              `Đối thủ có thể mua lại đất (x${ECONOMY.buyoutMultiplier}). Nếu thiếu tiền thanh toán, hãy bán tài sản.`,
            )}
          </span>
        </li>
        <li>
          <b>
            {t("Visez la victoire", "Winning the game", "Cách chiến thắng")}
          </b>
          <span>
            {t(
              "Dernier joueur debout, trois collections complètes, une ligne complète ou les quatre plages : plusieurs routes mènent à la victoire selon les réglages. À la fin du temps, la fortune totale départage les joueurs.",
              "Win by being the last player standing, completing three city groups, owning a whole side or all four beaches, depending on the room settings. When time runs out, highest net worth wins.",
              "Tùy luật phòng, bạn thắng khi là người cuối cùng còn lại, hoàn thành ba nhóm thành phố, sở hữu trọn một cạnh hoặc cả bốn bãi biển. Hết giờ, người có tổng tài sản cao nhất thắng.",
            )}
          </span>
        </li>
        <li>
          <b>{t("Enchères", "Auctions", "Đấu giá")}</b>
          <span>
            {t(
              "Refuser un terrain libre lance une enchère à 80 % du prix initial (si les événements sont actifs) ; les cartes Enchère ville et Enchère plage partent à 60 %, par paliers de +10 % jusqu’à 150 % max.",
              "Declining unowned land opens an auction at 80% of base price (with market events enabled); City Auction and Beach Auction cards start at 60%, rising by +10% steps up to 150%. Highest bid wins.",
              "Từ chối mua đất trống sẽ mở đấu giá từ 80% giá gốc (khi bật sự kiện thị trường); thẻ Đấu giá thành phố hoặc Bãi biển bắt đầu từ 60%, bước giá +10%, trần 150%, trả cao nhất thắng.",
            )}
          </span>
        </li>
        <li>
          <b>
            {t(
              vietnam ? "Plages et stations" : "Plages",
              "Beaches & Resorts",
              "Bãi biển / Resort",
            )}
          </b>
          <span>
            {t(
              `Achat ${money(ECONOMY.resortPrice)}. Le loyer grimpe selon le nombre possédé (${money(eco.resortRents[1])} / ${money(eco.resortRents[2])} / ${money(eco.resortRents[3])} / ${money(eco.resortRents[4])}). Sans construction et impossible à racheter.`,
              `Price ${money(ECONOMY.resortPrice)}. Rent scales with beaches owned (${money(eco.resortRents[1])} / ${money(eco.resortRents[2])} / ${money(eco.resortRents[3])} / ${money(eco.resortRents[4])}). No buildings and cannot be bought out.`,
              `Giá mua ${money(ECONOMY.resortPrice)}. Tiền thuê tăng theo số bãi biển sở hữu (${money(eco.resortRents[1])} / ${money(eco.resortRents[2])} / ${money(eco.resortRents[3])} / ${money(eco.resortRents[4])}), không xây nhà và không thể bị mua lại.`,
            )}
          </span>
        </li>
        <li>
          <b>{t("Banque", "Bank", "Ngân hàng")}</b>
          <span>
            {t(
              `Dépôt d’épargne de ${money(BANK_TERMS.principal)} -> rapporte ${money(BANK_TERMS.maturity)} en passant par le Départ (capital ${money(BANK_TERMS.principal)} remboursé d’office en cas de dette). Emprunt de ${money(BANK_TERMS.principal)} -> remboursement de ${money(BANK_TERMS.repayment)} au passage par le Départ.`,
              `Savings deposit ${money(BANK_TERMS.principal)} -> matures to ${money(BANK_TERMS.maturity)} on passing Start (${money(BANK_TERMS.principal)} principal auto-refunds to cover debt). Loan borrows ${money(BANK_TERMS.principal)} -> repays ${money(BANK_TERMS.repayment)} on passing Start.`,
              `Gửi tiết kiệm ${money(BANK_TERMS.principal)} -> nhận ${money(BANK_TERMS.maturity)} khi qua Xuất phát (tự hoàn gốc ${money(BANK_TERMS.principal)} nếu cần trả nợ). Vay ${money(BANK_TERMS.principal)} -> trả ${money(BANK_TERMS.repayment)} khi qua Xuất phát.`,
            )}
          </span>
        </li>
        <li>
          <b>
            {t("7 événements mondiaux", "7 World Events", "7 Sự kiện thế giới")}
          </b>
          <span>
            {t(
              "Tous les 3 à 5 tours, actif pendant 1 tour : Nouvel An lunaire, Jour des impôts, Tempête, Haute saison, Grand concert, Boom immobilier, Crise économique.",
              "Triggers every 3-5 rounds and lasts 1 round: Lunar New Year, Tax day, Central coast storm, Tourist season, Music festival, Property boom, Economic crisis.",
              "Xuất hiện mỗi 3-5 vòng, hiệu lực 1 vòng: Tết Nguyên Đán, Ngày thu thuế, Bão miền Trung, Mùa du lịch, Đại nhạc hội, Sốt đất, Khủng hoảng kinh tế.",
            )}
          </span>
        </li>
        <li>
          <b>{t("Effets spéciaux", "Special effects", "Hiệu ứng đặc biệt")}</b>
          <span>
            {t(
              `Coupure de courant (${CHANCE_AMOUNTS.powerCutLaps} passages par le Départ du propriétaire, perdue si changement de propriétaire), ${vietnam ? "Concert" : "Championnat"} (plafond x${eco.maxHostMultiplier}, déplacement ${money(eco.championshipFee)}, conservé sous règles standard), Festival (x2 toute la partie), Bouclier (bloque 1 attaque, pas le rachat), et cartes Évasion / Ange gardien / Coupon.`,
              `Power Cut (${CHANCE_AMOUNTS.powerCutLaps} owner passes of Start, clears on ownership change), ${vietnam ? "Concert" : "Championship"} (up to x${eco.maxHostMultiplier}, move fee ${money(eco.championshipFee)}, persists on ownership change in standard rules), Festival (x2 until match end), Shield (blocks 1 attack, not buyouts), plus Escape / Guardian Angel / Coupon cards.`,
              `Cúp điện (${CHANCE_AMOUNTS.powerCutLaps} vòng qua Xuất phát của chủ, mất khi đổi chủ), ${vietnam ? "Concert" : "Giải đấu"} (nhân tối đa x${eco.maxHostMultiplier}, phí dời ${money(eco.championshipFee)}, giữ khi đổi chủ dưới luật chuẩn), Lễ hội (x2 tới hết trận), Khiên (chặn 1 đòn tấn công, không chặn mua lại), cùng thẻ Vượt ngục / Thiên thần / Giảm giá.`,
            )}
          </span>
        </li>
        <li>
          <b>
            {t(
              "Salon, spectateurs et contrôle",
              "Lobby kick, spectators & controls",
              "Phòng chờ, khán giả & điều khiển",
            )}
          </b>
          <span>
            {t(
              "Le chef de salle peut exclure un joueur dans le salon avant le départ. Le mode Spectateur permet d’observer une partie en direct et de discuter sans prendre de siège.",
              "The room leader can kick seated players in the lobby before match start. Spectator mode lets viewers watch live matches and chat without taking a seat.",
              "Chủ phòng có thể kích người chơi trong phòng chờ trước khi bắt đầu. Chế độ Khán giả cho phép vào xem trận đấu và trò chuyện mà không chiếm ghế.",
            )}
          </span>
        </li>
      </ol>
      <LuckCardHelp config={config} />
      <section className="help-dice" aria-labelledby="help-dice-heading">
        <h3 id="help-dice-heading">
          {t("Le tirage des dés", "How dice are rolled", "Cách gieo xúc xắc")}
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
      <button type="button" className="button primary" onClick={onClose}>
        {t("C’est parti", "Got it", "Đã hiểu")}
        <Icon name="arrow" />
      </button>
    </dialog>
  );
}
