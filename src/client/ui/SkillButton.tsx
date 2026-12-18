import { translate as t } from "../i18n.js";

const CARDS: Record<number, readonly [string, string, string]> = {
  8: [
    "🛵 Motard : +2 cases pour 20 k",
    "🛵 Moto driver: +2 steps for 20 k",
    "🛵 Ông xe ôm: +2 bước, trả 20.000",
  ],
  9: [
    "🍻 Pote de comptoir : 30 k au plus riche",
    "🍻 Drinking buddy: tap 30 k from the richest",
    "🍻 Anh thợ nhậu: xin 30.000 từ người giàu nhất",
  ],
  10: [
    "👀 Commère : moitié de loyer au prochain",
    "👀 Gossip: halve your next rent",
    "👀 Chị dâu hóng: giảm nửa tiền thuê kế tiếp",
  ],
  11: [
    "💞 Entremetteuse : vous et le suivant +20 k",
    "💞 Matchmaker: you and the next player +20 k",
    "💞 Dì Ba mai mối: cả bạn và người kế +20.000",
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
