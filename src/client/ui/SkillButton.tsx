import { TROLL_CARDS } from "../../shared/board/economy.js";
import { translate as t } from "../i18n.js";

function scaleK(base: number, scalePercent: number): string {
  const scaled = Math.floor((base * scalePercent) / 100);
  const rounded =
    Math.floor(scaled / TROLL_CARDS.scaleStep) * TROLL_CARDS.scaleStep;
  return `${Math.floor(rounded / 1000)}k`;
}

function formatMult(scalePercent: number, sep: string): string {
  if (scalePercent % 100 === 0) return `x${scalePercent / 100}`;
  const text = (scalePercent / 100).toFixed(2).replace(/0+$/, "");
  return `x${text.replace(".", sep)}`;
}

export function SkillButton({
  skill,
  scalePercent = 100,
  blocked,
  onUse,
}: {
  skill: number;
  scalePercent?: number;
  blocked: boolean;
  onUse: () => void;
}) {
  const mVi = formatMult(scalePercent, ",");
  const mEn = formatMult(scalePercent, ".");
  const k = (base: number) => scaleK(base, scalePercent);

  const cards: Record<number, readonly [string, string, string]> = {
    0: [
      `Emprunter du sel : prendre ${k(TROLL_CARDS.saltSteal)} (${mVi})`,
      `Borrow Salt: take ${k(TROLL_CARDS.saltSteal)} (${mEn})`,
      `Mượn muối: lấy ${k(TROLL_CARDS.saltSteal)} (${mVi})`,
    ],
    1: [
      `Mariage de l'ex : +${k(TROLL_CARDS.weddingFee)}/joueur (${mVi})`,
      `Ex's Wedding: +${k(TROLL_CARDS.weddingFee)}/player (${mEn})`,
      `Đám cưới người yêu cũ: +${k(TROLL_CARDS.weddingFee)}/người (${mVi})`,
    ],
    2: [
      `Faux loto : +${k(TROLL_CARDS.lotteryWin)} ou -${k(TROLL_CARDS.lotteryLose)} (${mVi})`,
      `Fake Jackpot: +${k(TROLL_CARDS.lotteryWin)} or -${k(TROLL_CARDS.lotteryLose)} (${mEn})`,
      `Trúng số (giả): +${k(TROLL_CARDS.lotteryWin)} hoặc -${k(TROLL_CARDS.lotteryLose)} (${mVi})`,
    ],
    3: [
      `Colis COD : le plus riche paie ${k(TROLL_CARDS.bomCodFee)} (${mVi})`,
      `COD Prank: richest pays ${k(TROLL_CARDS.bomCodFee)} (${mEn})`,
      `Shipper bom hàng: giàu nhất nộp ${k(TROLL_CARDS.bomCodFee)} (${mVi})`,
    ],
    4: [
      `Offrande : -${k(TROLL_CARDS.ghostScatter)}, loyer -50% (${mVi})`,
      `Ghost Offering: share ${k(TROLL_CARDS.ghostScatter)}, -50% rent (${mEn})`,
      `Cúng cô hồn: chia ${k(TROLL_CARDS.ghostScatter)}, giảm 50% thuê (${mVi})`,
    ],
    5: [
      "Course égarée : -2 cases au suivant",
      "Lost Grab Ride: next player -2 steps",
      "Grab đi lạc: người sau -2 bước",
    ],
    6: [
      "Sandales échangées : échanger de case",
      "Wrong Slippers: swap tile with opponent",
      "Đổi dép nhầm: đổi chỗ đứng",
    ],
    7: [
      "Karaoké : bloquer loyer d'une ville 1 tour",
      "Karaoke: silence 1 opponent city 1 round",
      "Karaoke xóm: khóa thuê 1 thành phố 1 vòng",
    ],
    8: [
      `Contrefaçon : +25% achat/construction (max ${k(TROLL_CARDS.fakeGoodsCap)}, ${mVi})`,
      `Fake Goods: +25% next buy/build (max ${k(TROLL_CARDS.fakeGoodsCap)}, ${mEn})`,
      `Hàng giả: +25% mua/xây kế tiếp (tối đa ${k(TROLL_CARDS.fakeGoodsCap)}, ${mVi})`,
    ],
    9: [
      "À table ! : le suivant passe 1 tour",
      "Dinner Call: next player skips 1 turn",
      "Mẹ gọi về ăn cơm: người sau mất 1 lượt",
    ],
    10: [
      "Vol de talent : copier la carte d'un joueur",
      "Copy Vibe: use an opponent's card",
      "Xin vía: dùng ngay thẻ của đối thủ",
    ],
    11: [
      "Faux pauvre : payer 30% du prochain loyer",
      "Play Poor: pay only 30% on next rent",
      "Giả nghèo: lần sau chỉ trả 30% tiền thuê",
    ],
  };

  const card = cards[skill];
  if (!card) return null;
  const label = t(card[0], card[1], card[2]);
  return (
    <button
      className="button skill-button"
      type="button"
      aria-label={label}
      disabled={blocked}
      onClick={onUse}
    >
      <span aria-hidden="true">✦</span>
      <span>{label}</span>
    </button>
  );
}
