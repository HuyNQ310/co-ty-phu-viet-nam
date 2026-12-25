import { CHANCE_AMOUNTS, getBoard } from "../../shared/board/index.js";
import {
  type Action,
  actionCost,
  arrivalSalary,
  cashRankedOpponent,
  championshipCost,
  getProperty,
  type PublicState,
  propertyRefund,
  propertyRent,
  rentCardPayment,
  type Seat,
} from "../../shared/engine/index.js";
import { isVietnamBoard, ofName, translate as t } from "../i18n.js";
import { levelName, money, tileName, tilePrice } from "./board-display.js";
import type { BoardPickAction } from "./board-pick.js";
import { cardName } from "./chance-display.js";

const COPY = {
  auction: ["Enchères", "", "Auction", "", "Đấu giá", ""],
  roll: ["À vous de jouer !", "", "Your turn", "", "Đến lượt bạn!", ""],
  buy: ["Acheter cette ville", "", "Buy this city", "", "Mua thành phố", ""],
  build: ["Construire", "", "Build", "", "Xây dựng", ""],
  buyout: [
    "Racheter cette ville",
    "",
    "Buy out this city",
    "",
    "Mua lại thành phố",
    "",
  ],
  sell: [
    "Une dette à régler",
    "Choisissez une propriété à vendre pour payer votre dette.",
    "Settle your debt",
    "Choose a property to sell and raise cash for your debt.",
    "Thanh toán nợ",
    "Chọn tài sản để bán và trả khoản nợ hiện tại.",
  ],
  island: ["Quitter l’île", "", "Leave the Island", "", "Rời đảo", ""],
  travel: [
    "Choisissez votre destination",
    "Cliquez une case en surbrillance ou utilisez la liste.",
    "Choose a destination",
    "Click a highlighted space or use the list.",
    "Chọn điểm đến",
    "Nhấn vào ô đang sáng hoặc chọn trong danh sách.",
  ],
  host: [
    "Championnat",
    "Cliquez l’une de vos villes en surbrillance ou utilisez la liste.",
    "Championship",
    "Click one of your highlighted cities or use the list.",
    "Đăng cai",
    "Nhấn một thành phố của bạn trên bàn cờ hoặc chọn trong danh sách.",
  ],
  "card-target": [
    "Choisir une ville",
    "Choisissez la ville qui recevra l’effet de votre carte.",
    "Choose a city",
    "Choose the city to receive your card’s effect.",
    "Chọn thành phố",
    "Chọn thành phố nhận hiệu ứng của thẻ.",
  ],
  "rent-card": [
    "Régler le loyer",
    "Utilisez une carte de protection ou payez le loyer.",
    "Pay rent",
    "Use a protection card or pay the rent.",
    "Trả tiền thuê",
    "Dùng thẻ bảo vệ hoặc thanh toán tiền thuê.",
  ],
  "tai-xiu": [
    "Tài Xỉu",
    "Choisissez Grand (11-17) ou Petit (4-10) pour tenter de doubler votre mise.",
    "Over / Under",
    "Pick Over (11-17) or Under (4-10) to double your bet (triples lose).",
    "Tài Xỉu",
    "Chọn Tài (11-17) hoặc Xỉu (4-10) để x2 tiền cược (ra Bão thua).",
  ],
} as const;

export function cardTargetCopy(
  state: PublicState,
  card: Extract<
    NonNullable<PublicState["pending"]>,
    { kind: "card-target" }
  >["card"],
  seat: Seat,
): string {
  const opponent = (most: boolean) =>
    state.players.find(
      (player) => player.seat === cashRankedOpponent(state, seat, most),
    )?.name ?? t("un adversaire", "an opponent", "một đối thủ");
  switch (card) {
    case "Contractor":
      return t(
        "Choisissez votre ville qui recevra un niveau de construction offert.",
        "Choose one of your cities to receive a free building level.",
        "Chọn thành phố của bạn để nhận thêm một cấp công trình.",
      );
    case "Patron":
      return t(
        `Choisissez votre ville qui gagnera un niveau, payé par ${opponent(true)}.`,
        `Choose your city to gain a level, paid for by ${opponent(true)}.`,
        `Chọn thành phố để nâng một cấp do ${opponent(true)} chi trả.`,
      );
    case "Power Cut":
      return state.config.roundPowerCut
        ? t(
            `Choisissez la ville adverse privée de loyer pendant ${CHANCE_AMOUNTS.powerCutLaps} manches ou ${CHANCE_AMOUNTS.powerCutLaps} passages de son propriétaire par le Départ (selon la première échéance).`,
            `Choose the opponent’s city that earns no rent for ${CHANCE_AMOUNTS.powerCutLaps} rounds or until its owner passes Start ${CHANCE_AMOUNTS.powerCutLaps} times (whichever comes first).`,
            `Chọn thành phố đối thủ để cúp điện tối đa ${CHANCE_AMOUNTS.powerCutLaps} vòng hoặc đến khi chủ qua Xuất phát ${CHANCE_AMOUNTS.powerCutLaps} lần.`,
          )
        : t(
            `Choisissez la ville adverse privée de loyer pendant ${CHANCE_AMOUNTS.powerCutLaps} tours de son propriétaire.`,
            `Choose the opponent’s city that earns no rent for its owner’s next ${CHANCE_AMOUNTS.powerCutLaps} laps.`,
            `Chọn thành phố đối thủ để ngừng thu tiền thuê trong ${CHANCE_AMOUNTS.powerCutLaps} vòng của chủ sở hữu.`,
          );
    case "Forced Sale":
      return t(
        "Choisissez la propriété adverse à vendre. Son propriétaire est remboursé ; un hôtel perd seulement un niveau.",
        "Choose the opponent’s property to sell. Its owner is refunded; a Hotel only loses one level.",
        "Chọn tài sản đối thủ để buộc bán. Chủ được hoàn tiền; khách sạn chỉ bị hạ 1 cấp.",
      );
    case "Shield":
      return t(
        "Choisissez la propriété que le bouclier protégera de la prochaine attaque.",
        "Choose the property the shield will guard against the next attack.",
        "Chọn tài sản cần lá chắn bảo vệ khỏi đòn tấn công tiếp theo.",
      );
    case "Gift":
      return t(
        `Choisissez la ville que vous offrez à ${opponent(false)}.`,
        `Choose the city you give to ${opponent(false)}.`,
        `Chọn thành phố bạn tặng cho ${opponent(false)}.`,
      );
    case "Earthquake":
    case "Land Swap":
      return t(
        "Choisissez la ville adverse qui perdra un niveau de construction.",
        "Choose the opponent’s city that will lose a building level.",
        "Chọn thành phố đối thủ bị hạ một cấp công trình.",
      );
  }
}

export function decisionCopy(
  kind: keyof typeof COPY,
): readonly [string, string] {
  if (kind === "host")
    return [
      t("Championnat", "Championship", "Đăng cai"),
      t(
        "Cliquez l’une de vos villes en surbrillance ou utilisez la liste.",
        "Click one of your highlighted cities or use the list.",
        "Nhấn một thành phố của bạn trên bàn cờ hoặc chọn trong danh sách.",
      ),
    ];
  if (kind === "island")
    return [t("Quitter l’île", "Leave the Island", "Rời đảo"), ""];
  const [frTitle, frDesc, enTitle, enDesc, viTitle, viDesc] = COPY[kind];
  return [t(frTitle, enTitle, viTitle), t(frDesc, enDesc, viDesc)];
}

export function settledSale(state: PublicState): boolean {
  const pending = state.pending;
  return (
    state.config.sellBeyondDebt === true &&
    pending?.kind === "sell" &&
    (state.players.find((player) => player.seat === pending.seat)?.cash ?? 0) >=
      0
  );
}

export function actionKey(action: Action): string {
  return `${action.type}:${"level" in action ? action.level : "tile" in action ? action.tile : "card" in action ? action.card : "side" in action ? `${action.side}:${action.amount}` : "target" in action && action.target !== undefined ? action.target : ""}`;
}

export function actionLabel(action: Action, state: PublicState): string {
  switch (action.type) {
    case "Buy":
    case "Build":
      return `${levelName(action.level)} · ${money(actionCost(state, action))}`;
    case "Bid":
      return t("Enchérir", "Bid", "Trả giá");
    case "Roll":
      return t("Lancer les dés", "Roll the dice", "Gieo xúc xắc");
    case "Deposit":
      return t("Épargner", "Deposit", "Gửi tiết kiệm");
    case "Borrow":
      return t("Emprunter", "Borrow", "Vay vốn");
    case "UseSkill":
      return t("Compétence", "Skill card", "Dùng thẻ kỹ năng");
    case "PlayTaiXiu":
      return action.side === "tai"
        ? t("Grand (11-17)", "Over (11-17)", "Tài (11-17)")
        : t("Petit (4-10)", "Under (4-10)", "Xỉu (4-10)");
    case "RequestPause":
      return t("Demander une pause", "Request pause", "Xin tạm dừng");
    case "VotePause":
      return action.accept
        ? t("Accepter la pause", "Accept pause", "Đồng ý tạm dừng")
        : t("Refuser la pause", "Decline pause", "Từ chối tạm dừng");
    case "ResumeGame":
      return t("Reprendre la partie", "Resume game", "Tiếp tục ván");
    case "PayIsland":
      return t(
        `Payer la traversée · ${money(actionCost(state, action))}`,
        `Pay the fare · ${money(actionCost(state, action))}`,
        `Nộp phí · ${money(actionCost(state, action))}`,
      );
    case "UseEscapeCard":
      return t(
        "Utiliser la carte d’évasion",
        "Use the escape card",
        isVietnamBoard() ? "Dùng thẻ ra tù" : "Dùng thẻ thoát đảo",
      );
    case "Buyout":
      return t(
        `Racheter · ${money(actionCost(state, action))}`,
        `Buy out · ${money(actionCost(state, action))}`,
        `Mua lại · ${money(actionCost(state, action))}`,
      );
    case "Travel":
      return t("Voyager ici", "Travel here", "Bay tới đây");
    case "ChooseHost": {
      const cost = actionCost(state, action);
      const vn = isVietnamBoard();
      return state.championshipHost?.tile === action.tile
        ? t(
            "Renouveler le championnat",
            "Renew the championship",
            vn ? "Gia hạn Concert" : "Gia hạn giải đấu",
          )
        : cost > 0
          ? t(
              `Organiser le championnat · ${money(cost)}`,
              `Host the championship · ${money(cost)}`,
              vn
                ? `Tổ chức Concert · ${money(cost)}`
                : `Đăng cai · ${money(cost)}`,
            )
          : t(
              "Organiser le championnat",
              "Host the championship",
              vn ? "Tổ chức Concert" : "Đăng cai giải đấu",
            );
    }
    case "ChooseTarget":
      if (state.pending?.kind === "card-target") {
        const pending = state.pending;
        if (pending.card === "Land Swap" && pending.sourceTile !== undefined)
          return t(
            `Échanger ${tileName(pending.sourceTile, state.config)} contre ${tileName(action.tile, state.config)}`,
            `Swap ${tileName(pending.sourceTile, state.config)} for ${tileName(action.tile, state.config)}`,
            `Đổi ${tileName(pending.sourceTile, state.config)} lấy ${tileName(action.tile, state.config)}`,
          );
        const city = tileName(action.tile, state.config);
        if (pending.card === "Forced Sale")
          return t(
            `Forcer la vente ${ofName(city)}`,
            `Force the sale of ${city}`,
            `Buộc bán ${city}`,
          );
        if (pending.card === "Shield")
          return t(`Protéger ${city}`, `Protect ${city}`, `Bảo vệ ${city}`);
        if (pending.card === "Gift")
          return t(`Offrir ${city}`, `Give ${city}`, `Tặng ${city}`);
        if (pending.card === "Contractor" || pending.card === "Patron")
          return t(
            `Offrir un niveau à ${city}`,
            `Add a level to ${city}`,
            `Nâng cấp ${city}`,
          );
        if (pending.card === "Earthquake")
          return t(
            `Retirer un niveau à ${city}`,
            `Remove a level from ${city}`,
            `Hạ 1 cấp ${city}`,
          );
        if (pending.card === "Power Cut")
          return t(
            `Couper le courant à ${city}`,
            `Cut the power in ${city}`,
            `Cúp điện ${city}`,
          );
      }
      return t("Choisir cette ville", "Choose this city", "Chọn thành phố này");
    case "Sell":
      return t(
        "Vendre cette propriété",
        "Sell this property",
        "Bán tài sản này",
      );
    case "UseRentCard":
      return cardName(action.card);
    case "Hunt":
      return action.move;
    case "Decline":
      return state.pending?.kind === "sell"
        ? settledSale(state)
          ? t("Terminer les ventes", "Finish selling", "Bán xong")
          : t("Déclarer faillite", "Declare bankruptcy", "Tuyên bố phá sản")
        : state.pending?.kind === "rent-card"
          ? t(
              `Payer le loyer · ${money(rentCardPayment(state.pending.amount, null))}`,
              `Pay rent · ${money(rentCardPayment(state.pending.amount, null))}`,
              `Trả tiền thuê · ${money(rentCardPayment(state.pending.amount, null))}`,
            )
          : t("Passer", "Pass", "Bỏ qua");
  }
}

export function pickConfirmLabel(
  action: BoardPickAction,
  state: PublicState,
): string {
  switch (action.type) {
    case "Travel":
      return t(
        `Voyager à ${tileName(action.tile, state.config)} · ${money(actionCost(state, action))}`,
        `Travel to ${tileName(action.tile, state.config)} · ${money(actionCost(state, action))}`,
        `Bay đến ${tileName(action.tile, state.config)} · ${money(actionCost(state, action))}`,
      );
    case "ChooseHost": {
      const fee = championshipCost(state, action.tile);
      const vn = isVietnamBoard();
      const verb =
        state.championshipHost?.tile === action.tile
          ? t(
              "Renouveler le championnat",
              "Renew the Championship",
              vn ? "Gia hạn Concert" : "Gia hạn giải đấu",
            )
          : t(
              "Organiser le championnat",
              "Host the Championship",
              vn ? "Tổ chức Concert" : "Đăng cai giải đấu",
            );
      return `${verb} · ${fee > 0 ? money(fee) : t("gratuit", "free", "miễn phí")}`;
    }
    case "ChooseTarget":
      return actionLabel(action, state);
  }
}

const HOTEL = 4;

export function pickDetail(
  action: BoardPickAction,
  state: PublicState,
): string {
  const tile = action.tile;
  const property = getProperty(state, tile);
  const owner =
    property?.owner != null
      ? state.players.find((player) => player.seat === property.owner)
      : undefined;
  const resort = getBoard(state.config)[tile].kind === "resort";
  if (action.type === "ChooseTarget")
    return owner
      ? `${owner.name} · ${levelName(property?.level ?? 0)}`
      : levelName(property?.level ?? 0);
  if (getBoard(state.config)[tile].kind === "start")
    return t(
      `Salaire de ${money(arrivalSalary(state.config))} à l’arrivée`,
      `Collect ${money(arrivalSalary(state.config))} on arrival`,
      `Nhận lương ${money(arrivalSalary(state.config))} khi đến ô`,
    );
  if (owner)
    return resort
      ? t(
          `Votre plage · loyer ${money(propertyRent(state, tile))}`,
          `Your beach · rent ${money(propertyRent(state, tile))}`,
          `Bãi biển của bạn · thuê ${money(propertyRent(state, tile))}`,
        )
      : (property?.level ?? 0) >= HOTEL
        ? t(
            `Votre ville · ${levelName(HOTEL)}`,
            `Your city · ${levelName(HOTEL)}`,
            `Thành phố của bạn · ${levelName(HOTEL)}`,
          )
        : t(
            `Votre ville · ${levelName(property?.level ?? 0)} · construire`,
            `Your city · ${levelName(property?.level ?? 0)} · build`,
            `Thành phố của bạn · ${levelName(property?.level ?? 0)} · nâng cấp`,
          );
  return resort
    ? t(
        `Plage libre · ${money(tilePrice(tile, state) ?? 0)}`,
        `Unowned beach · ${money(tilePrice(tile, state) ?? 0)}`,
        `Bãi biển trống · ${money(tilePrice(tile, state) ?? 0)}`,
      )
    : t(
        `Ville libre · terrain ${money(tilePrice(tile, state) ?? 0)}`,
        `Unowned city · land ${money(tilePrice(tile, state) ?? 0)}`,
        `Đất trống · ${money(tilePrice(tile, state) ?? 0)}`,
      );
}

export function confirmLabel(action: Action, state: PublicState): string {
  switch (action.type) {
    case "Buy":
      return t(
        `Acheter · ${money(actionCost(state, action))}`,
        `Buy · ${money(actionCost(state, action))}`,
        `Mua · ${money(actionCost(state, action))}`,
      );
    case "Build":
      return t(
        `Construire · ${money(actionCost(state, action))}`,
        `Build · ${money(actionCost(state, action))}`,
        `Xây dựng · ${money(actionCost(state, action))}`,
      );
    case "Buyout":
      return t(
        `Confirmer le rachat · ${money(actionCost(state, action))}`,
        `Confirm buyout · ${money(actionCost(state, action))}`,
        `Xác nhận mua lại · ${money(actionCost(state, action))}`,
      );
    case "Sell":
      return t(
        `Vendre · ${money(propertyRefund(state, action.tile))}`,
        `Sell · ${money(propertyRefund(state, action.tile))}`,
        `Bán · ${money(propertyRefund(state, action.tile))}`,
      );
    case "Travel":
      return t(
        `Voyager ici · ${money(actionCost(state, action))}`,
        `Travel here · ${money(actionCost(state, action))}`,
        `Bay tới đây · ${money(actionCost(state, action))}`,
      );
    case "UseRentCard": {
      if (state.pending?.kind !== "rent-card")
        return actionLabel(action, state);
      const rent = rentCardPayment(state.pending.amount, action.card);
      return `${t("Utiliser la carte", "Use the card", "Dùng thẻ")} · ${rent > 0 ? money(rent) : t("gratuit", "free", "miễn phí")}`;
    }
    case "Decline":
      return state.pending?.kind === "sell" && !settledSale(state)
        ? t("Confirmer la faillite", "Confirm bankruptcy", "Xác nhận phá sản")
        : actionLabel(action, state);
    default:
      return actionLabel(action, state);
  }
}
