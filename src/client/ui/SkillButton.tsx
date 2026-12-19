import { translate as t } from "../i18n.js";

const CARDS: Record<number, readonly [string, string, string]> = {
  0: [
    "🧂 Voisin emprunteur : -30k à un joueur",
    "🧂 Borrow Salt: take 30k from an opponent",
    "🧂 Bà hàng xóm mượn muối: lấy 30k đối thủ",
  ],
  1: [
    "💌 Faire-part de l'ex : +20k par joueur",
    "💌 Ex's Wedding: +20k from each opponent",
    "💌 Đám cưới NYC: mỗi người mừng 20k",
  ],
  2: [
    "🎟️ Loto douteux : +80k ou -40k (50/50)",
    "🎟️ Fake Jackpot: +80k or -40k (50/50)",
    "🎟️ Trúng số (giả): +80k hoặc -40k (50/50)",
  ],
  3: [
    "📦 Colis COD : le plus riche paie 40k",
    "📦 COD Prank: richest pays 40k to bank",
    "📦 Shipper bom hàng: người giàu trả 40k",
  ],
  4: [
    "🕯️ Offrande : -30k partagés, -50% loyer",
    "🕯️ Ghost Offering: share 30k, halve next rent",
    "🕯️ Cúng cô hồn: rải 30k, giảm nửa thuê",
  ],
  5: [
    "🛵 Course perdue : -2 cases au suivant",
    "🛵 Lost Ride: next player -2 steps",
    "🛵 Grab đi lạc: người sau bị -2 bước",
  ],
  6: [
    "🩴 Échange de sandales : permutez de case",
    "🩴 Wrong Slippers: swap tile with opponent",
    "🩴 Đổi dép nhầm: đổi chỗ với 1 đối thủ",
  ],
  7: [
    "🎤 Karaoké bruyant : ville muette 1 tour",
    "🎤 Loud Karaoke: silence 1 city for 1 round",
    "🎤 Karaoke xóm: 1 thành phố mất thuê 1 vòng",
  ],
  8: [
    "🏷️ Contrefaçon : +25% prochain achat",
    "🏷️ Fake Goods: next player pays +25% buy",
    "🏷️ Hàng giả: người sau mua/xây đắt +25%",
  ],
  9: [
    "🍚 À table ! : le suivant passe son tour",
    "🍚 Dinner Call: next player skips turn",
    "🍚 Mẹ gọi ăn cơm: người sau mất 1 lượt",
  ],
  10: [
    "✨ Coup de chance : copiez un talent",
    "✨ Copy Vibe: copy & trigger an opponent skill",
    "✨ Xin vía: sao chép & dùng thẻ người khác",
  ],
  11: [
    "🪙 Faux pauvre : payez seulement 30% du loyer",
    "🪙 Play Poor: pay only 30% on next rent",
    "🪙 Giả nghèo: lần sau chỉ trả 30% tiền thuê",
  ],
};

export function SkillButton({
  skill,
  blocked,
  onUse,
}: {
  skill: number;
  blocked: boolean;
  onUse: () => void;
}) {
  const card = CARDS[skill];
  if (!card) return null;
  return (
    <button
      className="button skill-button"
      type="button"
      disabled={blocked}
      onClick={onUse}
    >
      {t(card[0], card[1], card[2])}
    </button>
  );
}
