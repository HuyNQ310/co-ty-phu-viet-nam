import { useEffect, useRef } from "react";
import { TROLL_CARDS } from "../../shared/board/economy.js";
import { ECONOMY, ruleEconomy } from "../../shared/board/index.js";
import {
  BANK_TERMS,
  chanceDeck,
  DEFAULT_GAME_CONFIG,
  economyRule,
  type GameConfig,
  TROLL_CHANCE_CARDS,
  WORLD_EVENTS,
} from "../../shared/engine/index.js";
import type { RoomConfig } from "../../shared/protocol/index.js";
import { isVietnamBoard, type Locale, useLocale } from "../i18n.js";
import DiceExplanation from "./DiceExplanation.js";
import "./HelpDialog.css";
import Icon from "./Icon.js";
import LuckCardHelp from "./LuckCardHelp.js";

export type HelpDialogProps = {
  open: boolean;
  onClose: () => void;
  locale?: Locale;
  mode?: RoomConfig["randomnessMode"];
  config?: GameConfig;
};

const DEFAULT_HELP_CONFIG: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  marketEvents: true,
  taiXiuTile: true,
  trollSkills: true,
  trollScaleRule: "50-400",
  trollChance: true,
  auctionRule: "quick",
  auctions: true,
};

function formatMoney(value: number, activeLocale: Locale): string {
  const intlLocale =
    activeLocale === "vi" ? "vi-VN" : activeLocale === "fr" ? "fr-CH" : "en-GB";
  if (Math.abs(value) >= 1_000_000) {
    return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 }).format(value / 1_000_000)} M`;
  }
  if (Math.abs(value) >= 1000) {
    return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 }).format(value / 1000)} k`;
  }
  return new Intl.NumberFormat(intlLocale).format(value);
}

export default function HelpDialog({
  open,
  onClose,
  locale,
  mode = "secure",
  config = DEFAULT_HELP_CONFIG,
}: HelpDialogProps) {
  const { locale: storeLocale } = useLocale();
  const activeLocale = locale ?? storeLocale;
  const t = (fr: string, en: string, vi: string) =>
    activeLocale === "fr" ? fr : activeLocale === "en" ? en : vi;
  const money = (value: number) => formatMoney(value, activeLocale);

  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const vietnam = isVietnamBoard();
  const eco = ruleEconomy(economyRule(config));
  const cardsCount = new Set(chanceDeck(config)).size;
  const trollChanceCount = TROLL_CHANCE_CARDS.length;
  const worldEventCount = WORLD_EVENTS.length;
  const minScale = TROLL_CARDS.scaleMinPercent / 100;
  const maxScale = TROLL_CARDS.scaleMaxPercent / 100;
  const scaleMinText =
    activeLocale === "en"
      ? `x${minScale}`
      : `x${String(minScale).replace(".", ",")}`;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!open) {
      if (el.open) el.close();
      const target = previousFocus.current;
      previousFocus.current = null;
      if (target?.isConnected) target.focus();
      return;
    }
    if (
      !previousFocus.current &&
      document.activeElement instanceof HTMLElement
    ) {
      previousFocus.current = document.activeElement;
    }
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
      const target = previousFocus.current;
      previousFocus.current = null;
      if (target?.isConnected) target.focus();
    };
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the backdrop click is a mouse shortcut; Escape and the close button cover the keyboard.
    <dialog
      ref={dialog}
      className="help-dialog"
      aria-labelledby="help-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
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
      <div className="help-body">
        <p className="help-lead">
          {t(
            "Une partie de 2 à 8 joueurs, avec des amis (en ligne ou sur le même écran) ou des bots.",
            "Two to eight players, with friends (online or on the same screen) or bots.",
            "Từ 2 đến 8 người chơi, đấu cùng bạn bè (trực tuyến hoặc chung máy) hoặc với máy.",
          )}
        </p>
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
            `Voir les ${cardsCount} cartes Surprise`,
            `View all ${cardsCount} luck cards`,
            `Xem cả ${cardsCount} thẻ cơ hội`,
          )}
          <Icon name="arrow" size={15} />
        </button>
        <ol className="rules-list">
          <li>
            <b>
              {t(
                "Plateaux, cartes & puissance des dés",
                "Boards, maps & 4-tier dice throw",
                "Quy mô phòng, 2 bản đồ & 4 mức lực tung xúc xắc",
              )}
            </b>
            <span>
              {t(
                "Le plateau s’adapte au nombre de places : 4 joueurs (32 cases), 6 joueurs (40 cases) ou 8 joueurs (48 cases), sur la carte Monde ou Vietnam (Dream City / Vieille ville, prison Hỏa Lò, scène Concert et aéroport Tân Sơn Nhất). Appuyez brièvement pour un lancer rapide ou maintenez Lancer pour doser la puissance (0-100 %) sur 4 paliers synchronisés entre les vues 3D et 2D. Un double rejoue si l’option est active ; 3 doubles de suite envoient sur l’île / en prison.",
                "The board scales with room capacity: 4 seats (32 tiles), 6 seats (40 tiles), or 8 seats (48 tiles), on the World or Vietnam map (Dream City / Old Quarter, Hỏa Lò Prison, Concert stage, and Tân Sơn Nhất Airport). Tap Roll for a quick throw, or hold Roll (or Space) to charge power (0-100%) across 4 synchronized tiers (Soft, Medium, Fast, Max) on both 3D and 2D boards. Doubles grant another roll when enabled; 3 consecutive doubles send you to the Island / Prison.",
                "Bàn cờ tự mở rộng theo quy mô phòng: 4 người (32 ô), 6 người (40 ô) hoặc 8 người (48 ô), cùng 2 bản đồ Thế giới và Việt Nam (Dream City / Phố cổ, Nhà tù Hỏa Lò, Sân khấu Concert, Sân bay Tân Sơn Nhất). Chạm nhanh để gieo mặc định hoặc nhấn giữ nút Gieo (hay phím Space) để nạp lực (0-100%) theo 4 mức đồng bộ cả 3D lẫn 2D (Nhẹ, Vừa, Mạnh, Cực mạnh). Gieo đôi được thêm lượt khi bật luật; 3 lần đôi liên tiếp phải vào Nhà tù Hỏa Lò / ra đảo.",
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Acheter, construire, racheter & Banque",
                "Buy, build, buyouts & Bank",
                "Mua đất, xây nhà, mua lại & Ngân hàng",
              )}
            </b>
            <span>
              {t(
                `Achetez des villes et construisez (1-3 maisons, Hôtel). Les groupes complets, Festivals (x2) et ${vietnam ? "Concerts" : "Championnats"} (jusqu’à x${eco.maxHostMultiplier}, déplacement ${money(eco.championshipFee)}) augmentent les loyers. Le rachat coûte x${ECONOMY.buyoutMultiplier} la valeur investie (hors niveaux protégés et plages). Plages : ${money(ECONOMY.resortPrice)} (loyer ${money(eco.resortRents[1])} / ${money(eco.resortRents[2])} / ${money(eco.resortRents[3])} / ${money(eco.resortRents[4])}). Banque : épargne ${money(BANK_TERMS.principal)} -> ${money(BANK_TERMS.maturity)} au Départ ; emprunt ${money(BANK_TERMS.principal)} -> ${money(BANK_TERMS.repayment)} au Départ.`,
                `Buy cities and build (1-3 houses, Hotel). Full color sets, Festivals (x2), and ${vietnam ? "Concerts" : "Championships"} (up to x${eco.maxHostMultiplier}, move fee ${money(eco.championshipFee)}) boost rent. Buyouts cost x${ECONOMY.buyoutMultiplier} invested value (protected top buildings and beaches cannot be bought out). Beaches cost ${money(ECONOMY.resortPrice)} (rent ${money(eco.resortRents[1])} / ${money(eco.resortRents[2])} / ${money(eco.resortRents[3])} / ${money(eco.resortRents[4])}). Bank: savings ${money(BANK_TERMS.principal)} -> ${money(BANK_TERMS.maturity)} on Start; loan ${money(BANK_TERMS.principal)} -> ${money(BANK_TERMS.repayment)} on Start.`,
                `Mua thành phố và xây dựng (1-3 nhà, Khách sạn). Đủ nhóm màu, Lễ hội (x2) và ${vietnam ? "Concert" : "Giải đấu"} (tối đa x${eco.maxHostMultiplier}, phí dời ${money(eco.championshipFee)}) giúp tăng tiền thuê. Có thể mua lại đất đối thủ với giá x${ECONOMY.buyoutMultiplier} vốn đầu tư (trừ công trình cấp cao được bảo vệ và Bãi biển). Bãi biển giá ${money(ECONOMY.resortPrice)} (thuê ${money(eco.resortRents[1])} / ${money(eco.resortRents[2])} / ${money(eco.resortRents[3])} / ${money(eco.resortRents[4])}). Ngân hàng: gửi ${money(BANK_TERMS.principal)} -> nhận ${money(BANK_TERMS.maturity)} khi qua Xuất phát; vay ${money(BANK_TERMS.principal)} -> trả ${money(BANK_TERMS.repayment)}.`,
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Objectif, 5 routes vers la victoire & limites",
                "Goal, 5 win conditions & limits",
                "Mục tiêu, 5 điều kiện thắng & giới hạn trận",
              )}
            </b>
            <span>
              {t(
                "Selon les réglages de la salle, gagnez en étant : (1) le dernier joueur en jeu ; (2) propriétaire de 3 groupes de villes complets ; (3) propriétaire de tout un côté du plateau ; (4) propriétaire des 4 plages ; ou (5) détenteur du plus haut patrimoine total (argent + valeur investie) à la fin du temps imparti (15-120 min ou illimité) ou de la limite de manches. En cas d’égalité : espèces, puis plages, puis ordre initial.",
                "Depending on room rules, win by: (1) being the last player standing; (2) completing 3 full city groups; (3) owning an entire board side; (4) owning all 4 beaches; or (5) holding the highest net worth (cash + invested value) when the time limit (15-120 min, or Unlimited) or round limit is reached. Ties break by cash, then beaches, then initial turn order.",
                "Tùy cài đặt phòng, bạn thắng khi đạt một trong 5 điều kiện: (1) người cuối cùng còn trụ lại; (2) hoàn thành 3 nhóm thành phố; (3) sở hữu trọn 1 cạnh bàn cờ; (4) sở hữu cả 4 bãi biển; hoặc (5) có tổng tài sản (tiền mặt + vốn đầu tư) cao nhất khi hết giới hạn thời gian (15-120 phút hoặc không giới hạn) hay giới hạn số vòng. Hòa sẽ xét tiền mặt, số bãi biển rồi thứ tự đi đầu.",
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Cartes de talent & 12 cartes Troll",
                "Skill cards & 12 Troll skills",
                "Thẻ Kỹ Năng & 12 Thẻ Troll",
              )}
            </b>
            <span>
              {t(
                `Les anciennes cartes passives se déclenchent automatiquement, tandis que les cartes actives et les 12 cartes Troll s’activent via le bouton Talent sous Lancer, pendant votre tour avant de lancer les dés. Après usage, un temps de repos s’affiche en manches restantes (4-10 manches). Tous les montants Troll s’ajustent automatiquement de ${scaleMinText} à x${maxScale} selon le patrimoine moyen de la table.`,
                `Legacy passive skills trigger automatically, while active skills and all 12 Troll skill cards are triggered via the Skill button under Roll on your turn before rolling dice. After use, a cooldown shows remaining rounds (4-10 rounds). All Troll card cash amounts auto-scale from ${scaleMinText} to x${maxScale} based on average table net worth (relative to 2M).`,
                `Thẻ bị động ở phòng cũ tự kích hoạt theo sự kiện, còn thẻ chủ động và toàn bộ 12 Thẻ Kỹ Năng Troll được bấm ở nút Kỹ năng ngay dưới nút Gieo trong lượt của bạn trước khi tung xúc xắc. Dùng xong sẽ hiện hồi chiêu theo số vòng còn lại (4-10 vòng). Mức tiền của 12 thẻ Troll tự động cân bằng từ ${scaleMinText} đến x${maxScale} theo tài sản trung bình của cả bàn (mốc 2M).`,
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Case Tài Xỉu en 3 manches",
                "3-round Over / Under (Tài Xỉu) tile",
                "Ô Tài Xỉu 3 vòng (bản đồ Việt Nam)",
              )}
            </b>
            <span>
              {t(
                "Sur la case Tài Xỉu, pariez 100 k ou 200 k jusqu’à 3 manches d’affilée (ou arrêtez à tout moment). Choisissez Grand (11-17) ou Petit (4-10) sur 3 dés pour gagner +100 % de la mise. Attention : un Triple (3 faces identiques) fait gagner la banque et perdre les deux camps.",
                "Landing on Tài Xỉu lets you bet 100 k or 200 k (or remaining cash) for up to 3 consecutive rounds, or stop anytime. Pick Over (11-17) or Under (4-10) on 3 dice for a 1:1 payout. Watch out: a Triple (3 matching dice) means the house wins and any bet loses.",
                "Khi dừng ở ô Tài Xỉu, bạn có thể cược 100k hoặc 200k (hoặc toàn bộ tiền hiện có) tối đa 3 vòng liên tiếp, hoặc bấm Dừng chơi bất cứ lúc nào. Đoán đúng Tài (11-17) hoặc Xỉu (4-10) trên 3 viên xúc xắc nhận thưởng 1:1 (+tiền cược). Lưu ý: ra Bão / Triple (3 mặt giống nhau) thì nhà cái ăn, đặt Tài hay Xỉu đều thua cược.",
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                `Cartes Surprise, ${trollChanceCount} cartes Troll & jauge d’équilibre`,
                `Luck cards, ${trollChanceCount} Troll cards & deck summary bar`,
                `Bộ bài Cơ Hội, ${trollChanceCount} lá Troll & thanh tỷ lệ`,
              )}
            </b>
            <span>
              {t(
                `Le paquet révisé associe cartes classiques, cartes Marché (si les événements sont actifs) et ${trollChanceCount} cartes Surprise Troll vietnamiennes lorsque l’option est activée. La barre de synthèse dans Cartes Surprise indique la répartition Favorable / Chaotique / Pénalisant du paquet actif.`,
                `The reworked deck combines classic Luck cards, Market cards (when Market Events are enabled), and ${trollChanceCount} Vietnamese Troll Chance cards when Troll Chance is turned on. The ChanceDeckSummary bar below displays exact counts and percentages across Beneficial, Chaotic/Neutral, and Adverse cards.`,
                `Bộ bài Cơ Hội mở rộng gồm bộ chuẩn, thẻ Thị trường (khi bật Sự kiện) và ${trollChanceCount} lá Cơ Hội Troll đậm chất Việt khi bật tùy chọn Cơ Hội Troll trong phòng. Thanh tóm tắt tỷ lệ bên dưới giúp xem nhanh phần trăm 3 nhóm: Có lợi / Hỗn loạn-Trung tính / Bất lợi trước khi bấm từng lá xem chi tiết.`,
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                `${worldEventCount} événements mondiaux & bannière WorldNotice`,
                `${worldEventCount} World Events & WorldNotice`,
                `${worldEventCount} Sự kiện Thế giới / Thị trường`,
              )}
            </b>
            <span>
              {t(
                `Avec les événements actifs, l’un des ${worldEventCount} événements mondiaux se déclenche toutes les 3-5 manches pour tout le plateau (Nouvel An, Impôts, Tempête, Heure dorée x3, Coupure tournante, Inflation, Plages gratuites...). La bannière WorldNotice affiche l’effet en cours et les manches restantes.`,
                `When Market Events are enabled, one of ${worldEventCount} World Events triggers every 3-5 rounds across the whole board (Lunar New Year, Tax Day, Storm, Golden Hour x3, Rolling Blackout, Inflation, Free Resorts, and more). The WorldNotice banner shows the active effect and remaining rounds.`,
                `Khi bật Sự kiện thị trường, cứ mỗi 3-5 vòng sẽ nổ ra ngẫu nhiên 1 trong ${worldEventCount} sự kiện toàn bàn (Tết Nguyên Đán, Ngày thu thuế, Bão miền Trung, Giờ vàng x3, Cắt điện luân phiên, Lạm phát, Sốt đất ảo x2,5, Biển đảo miễn phí...). Xem ngay hiệu ứng và số vòng hiệu lực còn lại trên thông báo WorldNotice.`,
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Enchères rapides, météo & éclairage Jour/Nuit",
                "Quick auctions, weather & Day/Night lighting",
                "Đấu giá nhanh, công tắc phòng, thời tiết & Ngày/Đêm",
              )}
            </b>
            <span>
              {t(
                "L’hôte peut activer ou couper les enchères. En mode Enchère rapide, refuser un terrain ouvre une vente à 80 % (+10 % par palier, plafond 110 %, 10 s par tour, sans le joueur qui a refusé ; les cartes Enchère partent à 60 % jusqu’à 150 %). La météo évolue sur 4 saisons et les paramètres permettent de basculer l’éclairage Auto / Jour / Nuit.",
                "Hosts can toggle declined-land auctions ON or OFF. With Quick Auctions, declining unowned land opens bidding at 80% (+10% steps, 110% cap, 10s per turn, excluding the declining player; Luck auction cards run 60%-150%). Seasonal weather cycles across 4 seasons, and Personal Settings let you switch board lighting between Auto, Day, and Night.",
                "Chủ phòng có thể bật/tắt đấu giá đất bỏ qua. Ở chế độ Đấu giá nhanh, từ chối đất trống sẽ mở đấu giá công bằng từ 80% giá gốc (bước giá +10%, trần 110%, tối đa 10 giây/lượt và người từ chối không tham gia; thẻ Đấu giá chạy từ 60% đến 150%). Thời tiết xoay vòng 4 mùa Xuân-Hạ-Thu-Đông và Cài đặt cá nhân cho phép chỉnh ánh sáng Tự động / Ban ngày / Ban đêm.",
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Personnages 3D, garde-robe, photo & modèles .glb",
                "3D characters, wardrobe, face photo & .glb portal",
                "Nhân vật 3D, Tủ đồ, Ảnh mặt & Cổng nhân vật .glb",
              )}
            </b>
            <span>
              {t(
                "11 personnages (Classique, 8 styles vietnamiens, Gojo, Muichiro, Frieren) et une garde-robe 3D dans le salon (9 tenues, 7 coiffures, 6 teints, 6 chapeaux dont le Nón lá, 3 expressions et 12 couleurs de propriété). Importez votre photo de visage ou utilisez 8 modèles 3D .glb synchronisés en ligne (Anya, Beemo, Frieren, Gojo, Goku, Luffy, Muichiro, Yasuo) ou testez un fichier .glb local. Musique pentatonique régionale au Vietnam et bannières Signature Moments.",
                "Choose from 11 characters (Classic Traveller, 8 themed/Vietnamese styles, Gojo, Muichiro, Frieren) in the 3D Lobby Wardrobe (9 outfits, 7 hairstyles, 6 skin tones, 6 headwear options including Nón lá, 3 expressions, and 12 ownership colors). Upload a custom face photo (FacePhotoHead) or use the 8 synced .glb 3D characters (Anya, Beemo, Frieren, Gojo, Goku, Luffy, Muichiro, Yasuo), plus a local .glb file preview. Includes Vietnamese regional pentatonic chimes and Signature Moment banners.",
                "Tùy biến 11 nhân vật (Du khách, 8 nhân vật Việt Nam/chủ đề, Gojo, Muichiro, Frieren) trong Tủ đồ 3D phòng chờ (9 trang phục, 7 kiểu tóc, 6 màu da, 6 mũ gồm Nón lá, 3 biểu cảm và 12 màu sở hữu). Hỗ trợ tải ảnh mặt (FacePhotoHead) và 8 nhân vật 3D .glb đồng bộ online (Anya, Beemo, Frieren, Gojo, Goku, Luffy, Muichiro, Yasuo), kèm nút thử file .glb từ máy. Có chuông ngũ cung Bắc-Trung-Nam và hiệu ứng Signature Moments.",
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Spectateurs & encouragements (CheerBurst)",
                "Spectators & cheers (CheerBurst)",
                "Khán giả (Spectator) & Cổ vũ (CheerBurst)",
              )}
            </b>
            <span>
              {t(
                "Le mode Spectateur permet d’ouvrir un lien de visionnage en lecture seule : les spectateurs suivent la partie sans occuper de siège, discutent dans le chat et envoient des effets CheerBurst animés et sonores.",
                "Spectator mode lets hosts share a read-only watch link so viewers can follow live matches without taking a seat, chat with the room, and trigger animated CheerBurst effects and audio cues.",
                "Chế độ Khán giả cho phép vào xem phòng chỉ-đọc qua liên kết xem trực tiếp mà không chiếm ghế, trò chuyện cùng phòng và gửi hiệu ứng cổ vũ CheerBurst kèm âm thanh.",
              )}
            </span>
          </li>
          <li>
            <b>
              {t(
                "Gestion du salon, clarté visuelle & comptes à rebours",
                "Lobby kick, owner clarity & effect countdowns",
                "Quản lý phòng, nhận diện chủ & đếm ngược hiệu ứng",
              )}
            </b>
            <span>
              {t(
                "Le chef de salle peut exclure un joueur dans le salon avant le départ. Sur le plateau, chaque bien affiche un bandeau coloré avec le numéro de siège, les monuments/plages/concerts portent un drapeau de propriétaire et les biens à vendre sont encadrés d’or. Les compteurs affichent en direct les manches/tours restants pour : Coupure de courant, loyer bloqué (Karaoké/Blackout), recharge du Talent, Événement mondial et prison Hỏa Lò.",
                "The room leader can kick seated players in the lobby before match start. On the board, owned spaces show a colored price strip and seat badge, Landmarks/Resorts/Concerts display owner flags, and properties up for sale highlight with a gold border. Live countdowns show remaining rounds/laps for Power Cut, Silenced/Locked Rent (Karaoke/Blackout Hood), Skill Cooldown, World Events, and Hỏa Lò Prison / Island turns.",
                "Chủ phòng có thể mời (kick) người chơi ra khỏi phòng chờ trước khi bắt đầu ván. Trên bàn cờ, ô đất hiện dải màu + số ghế chủ sở hữu, địa danh/resort/concert cắm cờ chủ và ô đang rao bán có viền vàng nổi bật. Đồng hồ đếm ngược hiển thị trực tiếp số vòng/lượt còn lại của Cúp điện, Khóa thuê (Karaoke/Blackout Hood), hồi chiêu Kỹ năng, Sự kiện thế giới và lượt ở tù Hỏa Lò.",
              )}
            </span>
          </li>
        </ol>
        {open && <LuckCardHelp config={config} />}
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
        <div className="help-footer">
          <button type="button" className="button primary" onClick={onClose}>
            {t("C’est parti", "Got it", "Đã hiểu")}
            <Icon name="arrow" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
