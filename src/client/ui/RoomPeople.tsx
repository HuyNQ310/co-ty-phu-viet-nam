import { AnimatePresence, motion } from "motion/react";
import type { CSSProperties, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import type { BotDifficulty, Seat } from "../../shared/engine/index.js";
import type { LobbyState } from "../../shared/protocol/index.js";
import { useDirector } from "../director/director.js";
import { useLocale } from "../i18n.js";
import { setSeatGlbId } from "../scene/glb-registry.js";
import ActionButton from "./ActionButton.js";
import { PALETTE, PLAYER_COLORS } from "./board-display.js";
import { botDifficultyName, nextBotDifficulty } from "./bot-display.js";
import { useSeatCharacterLabel, WardrobeEditor } from "./Characters.js";
import Icon from "./Icon.js";
import PlayerAvatar from "./PlayerAvatar.js";
import "./RoomPeople.css";
import { SkillCardArt } from "./SkillCardArt.js";

function ChooseLook({
  seat,
  value,
  disabled,
  save,
  seats,
  isDeviceSeat,
}: {
  seats: LobbyState["seats"];
  seat: Seat;
  value: number;
  disabled: boolean;
  isDeviceSeat?: boolean;
  save: (
    seat: Seat,
    value: number,
    color: number,
    skill: number,
    glbId?: string | null,
  ) => void;
}) {
  const { t } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(value);
  const currentSeat = seats.find((s) => s.seat === seat);
  const current = currentSeat?.color ?? seat;
  const [color, setColor] = useState<number>(current);
  const currentGlb = currentSeat?.glbId ?? null;
  const [glbId, setGlbId] = useState<string | null>(currentGlb);
  const characterLabel = useSeatCharacterLabel(seat, value, currentGlb);
  const owner = (i: number) =>
    seats.find(
      (s) => s.control && s.seat !== seat && (s.color ?? s.seat) === i,
    );
  const labels = [
    t("Rouge", "Red", "Đỏ"),
    t("Bleu", "Blue", "Xanh dương"),
    t("Violet", "Purple", "Tím"),
    t("Vert", "Green", "Xanh lá"),
    t("Orange", "Orange", "Cam"),
    t("Rose", "Pink", "Hồng"),
    t("Sarcelle", "Teal", "Xanh cổ vịt"),
    t("Taupe", "Taupe", "Nâu xám"),
    t("Or", "Gold", "Vàng"),
    t("Indigo", "Indigo", "Chàm"),
    t("Olive", "Olive", "Xanh ô liu"),
    t("Brique", "Brick", "Đỏ gạch"),
  ];
  const selected = seats.find((s) => s.seat === seat)?.skill ?? 0;
  const [skill, setSkill] = useState(selected);
  const [cards, setCards] = useState(false);
  const title = t("Cartes de talent", "Skill cards", "Thẻ kỹ năng");
  const cd = (n: number, scaled = false) =>
    scaled
      ? t(
          `Repos ${n} tours · selon richesse`,
          `${n}-round CD · scales with table`,
          `Hồi ${n} vòng · tăng theo độ giàu bàn`,
        )
      : t(`Repos ${n} tours`, `${n}-round CD`, `Hồi ${n} vòng`);
  const skills: readonly [string, string, string, string][] = [
    [
      t("Voisin emprunteur", "Borrowing Neighbor", "Mượn muối"),
      cd(4, true),
      t(
        "Prend 30k (15k-120k selon la table) à un adversaire au hasard.",
        "Take 30k (15k-120k as the table grows) from a random opponent.",
        "Lấy 30k của một đối thủ ngẫu nhiên (không phải trả lại).",
      ),
      t(
        "Base 30k, ajustée de 15k à 120k selon le patrimoine moyen de la table.",
        "Starts at 30k base and automatically adjusts between 15k and 120k.",
        "Mức lấy tự điều chỉnh từ 15k đến 120k theo độ giàu của cả bàn.",
      ),
    ],
    [
      t("Mariage de l'ex", "Ex's Wedding", "Đám cưới người yêu cũ"),
      cd(6, true),
      t(
        "Chaque adversaire doit vous offrir 20k.",
        "Each opponent must gift you 20k.",
        "Mỗi đối thủ phải mừng bạn 20k.",
      ),
      t(
        "Base 20k par joueur, ajustée entre 10k et 80k selon la richesse de la table.",
        "Each opponent gifts 10k-80k depending on how rich the table is.",
        "Mỗi người mừng từ 10k đến 80k tùy độ giàu trung bình của bàn.",
      ),
    ],
    [
      t("Faux jackpot", "Fake Jackpot", "Trúng số (giả)"),
      cd(5, true),
      t(
        "Pile ou face 50/50 : recevez 80k ou perdez 40k.",
        "50/50 chance: gain 80k or lose 40k.",
        "May rủi 50/50: bạn nhận 80k hoặc mất 40k.",
      ),
      t(
        "Gain entre 40k et 320k ou perte entre 20k et 160k selon la table.",
        "Win 40k-320k or lose 20k-160k automatically scaled to the match.",
        "Nhận 40k-320k hoặc mất 20k-160k tùy độ giàu hiện tại của bàn.",
      ),
    ],
    [
      t("Colis COD piégé", "COD Prank", "Shipper bom hàng"),
      cd(5, true),
      t(
        "L'adversaire avec le plus de cash verse 40k à la banque.",
        "The opponent with the most cash pays 40k to the bank.",
        "Đối thủ nhiều tiền mặt nhất phải nộp 40k cho ngân hàng.",
      ),
      t(
        "Cible toujours le plus riche en cash (20k-160k selon la table).",
        "Always hits the richest cash opponent for 20k-160k.",
        "Luôn trừ đối thủ nhiều tiền mặt nhất từ 20k đến 160k.",
      ),
    ],
    [
      t("Offrande aux esprits", "Ghost Offering", "Cúng cô hồn"),
      cd(5, true),
      t(
        "Partagez 30k aux adversaires. Prochain loyer réduit de moitié (max 60k).",
        "Share 30k with opponents. Next rent is halved (max 60k off).",
        "Bạn chia 30k cho các đối thủ. Lần trả thuê kế tiếp được giảm một nửa.",
      ),
      t(
        "Partage 15k-120k et réduit le prochain loyer de 50% (plafond 30k-240k).",
        "Share 15k-120k total; your next rent is 50% off (up to 30k-240k off).",
        "Chia 15k-120k cho mọi người; lần thuê sau giảm 50%, tối đa 30k-240k.",
      ),
    ],
    [
      t("Course égarée", "Lost Grab Ride", "Grab đi lạc"),
      cd(5),
      t(
        "Le joueur suivant perd 2 cases au prochain lancer (min 1 case).",
        "The player after you loses 2 steps on their next roll (min 1 step).",
        "Người đi sau bạn bị bớt 2 bước ở lượt tới (luôn đi ít nhất 1 bước).",
      ),
      t(
        "Réduit son prochain total de dés de 2 pas.",
        "Subtracts 2 from their next dice movement total.",
        "Trừ 2 bước vào tổng điểm xúc xắc lượt kế tiếp của họ.",
      ),
    ],
    [
      t("Sandales échangées", "Wrong Slippers", "Đổi dép nhầm"),
      cd(7),
      t(
        "Échangez votre position avec celle d'un adversaire.",
        "Swap your board position with an opponent.",
        "Đổi chỗ đứng của bạn với một đối thủ ngẫu nhiên.",
      ),
      t(
        "Permute immédiatement les cases des deux joueurs.",
        "Immediately swaps tiles between you and a random opponent.",
        "Hoán đổi ngay vị trí hiện tại trên bàn cờ giữa hai người.",
      ),
    ],
    [
      t("Karaoké du quartier", "Neighborhood Karaoke", "Karaoke xóm"),
      cd(6),
      t(
        "La ville la plus haute d'un adversaire ne perçoit aucun loyer pendant 1 tour.",
        "An opponent's highest-level city collects no rent for 1 round.",
        "Thành phố cấp cao nhất của đối thủ không thu được tiền thuê trong 1 vòng.",
      ),
      t(
        "Aucun loyer n'est payé sur cette ville jusqu'au tour suivant.",
        "Anyone landing on that city pays 0 rent for 1 round.",
        "Tạm khóa thu tiền thuê tại thành phố đó đến hết vòng kế tiếp.",
      ),
    ],
    [
      t("Contrefaçon", "Fake Goods", "Hàng giả"),
      cd(6, true),
      t(
        "Le prochain achat ou construction du joueur suivant coûte +25% (max 80k).",
        "Next buy or build by the player after you costs +25% (max 80k).",
        "Lần mua đất hoặc xây nhà kế tiếp của người đi sau đắt thêm 25%.",
      ),
      t(
        "Surcharge de 25% plafonnée entre 40k et 320k selon la table.",
        "Adds +25% surcharge, capped between 40k and 320k as the match progresses.",
        "Phụ thu thêm 25% chi phí, tối đa từ 40k đến 320k tùy độ giàu bàn.",
      ),
    ],
    [
      t("Maman appelle à table", "Mom Calls for Dinner", "Mẹ gọi về ăn cơm"),
      cd(10),
      t(
        "Le joueur après vous perd un tour.",
        "The player after you loses one turn.",
        "Người đi sau bạn mất một lượt.",
      ),
      t(
        "Saute son prochain tour de lancer de dés.",
        "Skips their next dice roll turn completely.",
        "Bỏ qua hoàn toàn lượt gieo xúc xắc kế tiếp của người đi sau bạn.",
      ),
    ],
    [
      t("Vol de talent", "Copy Vibe", "Xin vía"),
      cd(6),
      t(
        "Utilisez immédiatement la carte d'un adversaire au hasard.",
        "Immediately use the card of a random opponent.",
        "Dùng ngay thẻ kỹ năng của một đối thủ ngẫu nhiên.",
      ),
      t(
        "Copie et déclenche la carte selon la richesse actuelle de la table.",
        "Copies and triggers their card using current table amounts.",
        "Sao chép và kích hoạt ngay thẻ đó với mức tiền hiện tại của bàn.",
      ),
    ],
    [
      t("Faux pauvre", "Play Poor", "Giả nghèo"),
      cd(9),
      t(
        "Lors du prochain loyer à payer, vous ne payez que 30%.",
        "On your next rent payment, you only pay 30%.",
        "Lần trả tiền thuê kế tiếp, bạn chỉ trả 30%.",
      ),
      t(
        "Montant arrondi à l'entier supérieur, sans plafond fixe.",
        "Rounded up to the nearest integer, with no fixed cap.",
        "Làm tròn lên số nguyên, áp dụng cho mọi mức tiền thuê.",
      ),
    ],
  ];
  return (
    <>
      <button
        className="seat-choice"
        type="button"
        disabled={disabled}
        onClick={() => {
          setDraft(value);
          setSkill(selected);
          setCards(false);
          setColor(current);
          setGlbId(currentGlb);
          ref.current?.showModal();
        }}
      >
        {characterLabel} · {t("Couleur", "Color", "Màu")} ✎
      </button>
      <dialog
        className="look-dialog"
        ref={ref}
        aria-label={t("Personnage", "Character", "Nhân vật")}
      >
        <div className="customize-tabs">
          <button
            type="button"
            aria-pressed={!cards}
            onClick={() => setCards(false)}
          >
            {t("Personnage", "Character", "Nhân vật & màu")}
          </button>
          <button
            type="button"
            aria-pressed={cards}
            onClick={() => setCards(true)}
          >
            {title}
          </button>
        </div>
        {cards ? (
          <section className="skill-cards">
            <h3>
              {t("Cartes de talent", "Troll Skill Cards", "Thẻ kỹ năng troll")}
            </h3>
            <p>
              {t(
                "Cliquez sur la carte à votre tour, avant de lancer les dés. Après usage, attendez les tours de repos.",
                "Press the card on your turn before rolling dice. After use, wait the cooldown rounds to reuse.",
                "Bấm thẻ trong lượt của bạn, trước khi gieo xúc xắc. Dùng xong phải chờ đủ số vòng mới dùng lại được.",
              )}
            </p>
            <p>
              {t(
                "Les montants s'ajustent automatiquement selon la richesse du plateau : de moitié (x0,5) au début jusqu'à 4 fois (x4) quand la table est riche.",
                "Card cash amounts adjust automatically to the table's wealth: from half (x0.5) early on up to 4x when players build up.",
                "Số tiền trên thẻ tự động điều chỉnh theo độ giàu của cả bàn: từ một nửa (x0,5) khi bàn ít tiền đến tối đa gấp 4 lần (x4) khi mọi người xây nhiều nhà.",
              )}
            </p>
            {skills.map(([name, kindTag, detail, how], i) => (
              <button
                key={name}
                type="button"
                className="skill-card-item"
                aria-pressed={skill === i}
                onClick={() => setSkill(i)}
              >
                <SkillCardArt index={i} />
                <div className="skill-card-copy">
                  <div className="skill-card-head">
                    <b>
                      {skill === i ? "✓ " : ""}
                      {name}
                    </b>
                    <em className="skill-kind-tag">{kindTag}</em>
                  </div>
                  <span className="skill-card-detail">{detail}</span>
                  <small className="skill-card-how">{how}</small>
                </div>
              </button>
            ))}
            <p>
              {t(
                "Maximum 70 k par passage.",
                "Up to 70 k per crossing.",
                "Tối đa 70.000 mỗi lần qua Xuất phát.",
              )}
            </p>
          </section>
        ) : (
          <>
            <WardrobeEditor
              seat={seat}
              value={draft}
              onChange={setDraft}
              previewColor={PALETTE[color]}
              glbId={glbId}
              onGlbChange={setGlbId}
            />
            <fieldset className="ownership-colors">
              <legend>
                {t("Couleur", "Property color", "Màu sở hữu")} · {labels[color]}
              </legend>
              {PALETTE.map((hex, i) => {
                const taken = owner(i);
                const label = labels[i] + (taken ? ` · ${taken.name}` : "");
                return (
                  <button
                    key={hex}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={color === i}
                    disabled={!!taken}
                    style={{ backgroundColor: hex }}
                    onClick={() => setColor(i)}
                  >
                    {taken ? "×" : color === i ? "✓" : ""}
                  </button>
                );
              })}
            </fieldset>
          </>
        )}
        {owner(color) && (
          <p role="alert">
            {t("Couleur prise", "Color taken", "Màu đã có người chọn")} ·{" "}
            {owner(color)?.name}
          </p>
        )}
        <footer>
          <button type="button" onClick={() => ref.current?.close()}>
            {t("Annuler", "Cancel", "Hủy")}
          </button>
          <button
            className="button primary"
            type="button"
            disabled={disabled || !!owner(color)}
            onClick={() => {
              save(seat, draft, color, skill, glbId);
              if (isDeviceSeat) setSeatGlbId(seat, glbId);
              ref.current?.close();
            }}
          >
            {t("Choisir", "Select", "Chọn")}
          </button>
        </footer>
      </dialog>
    </>
  );
}

export { PlayerAvatar };

/** The same avatar renderer is used in the lobby, HUD and leader choices. */
export function RoomLeaderPicker({
  lobby,
  leader,
  disabled,
  onTransferHost,
}: {
  lobby: LobbyState;
  leader: boolean;
  disabled: boolean;
  onTransferHost: (seat: Seat) => void;
}) {
  const { t } = useLocale();
  return (
    <section className="room-leader-picker" aria-labelledby="room-leader-title">
      <h3 id="room-leader-title">
        {leader
          ? t("Changer le chef de salle", "Change room leader", "Đổi chủ phòng")
          : t("Joueurs", "Players", "Người chơi")}
      </h3>
      <ul>
        {lobby.seats
          .filter((entry) => entry.control !== null)
          .map((entry) => {
            const current = entry.seat === lobby.hostSeat;
            const eligible =
              leader &&
              !current &&
              entry.control === "human" &&
              entry.controller === null;
            const status = current
              ? t("Chef de salle", "Room leader", "Chủ phòng")
              : entry.control === "bot"
                ? t("Bot", "Bot", "Máy")
                : entry.controller !== null
                  ? t("Joueur local", "Local player", "Người chơi cùng máy")
                  : !entry.online
                    ? t("Absent", "Away", "Vắng mặt")
                    : t("Joueur", "Player", "Người chơi");
            return (
              <li key={entry.seat}>
                <ActionButton
                  type="button"
                  className="room-leader-choice"
                  data-seat={entry.seat}
                  data-leader={current}
                  disabled={disabled || !eligible}
                  disabledReason={
                    disabled
                      ? t(
                          "En attente de la connexion au serveur.",
                          "Waiting for the server connection.",
                          "Đang chờ kết nối máy chủ.",
                        )
                      : !leader
                        ? t(
                            "Seul le chef de salle peut transmettre ce rôle.",
                            "Only the room leader can pass on this role.",
                            "Chỉ chủ phòng mới được chuyển quyền.",
                          )
                        : current
                          ? t(
                              "Ce joueur est déjà chef de salle.",
                              "This player is already the room leader.",
                              "Người này đã là chủ phòng.",
                            )
                          : t(
                              "Choisissez un joueur humain qui dispose de sa propre connexion.",
                              "Choose a human player with their own connection.",
                              "Chọn người chơi thật có kết nối riêng.",
                            )
                  }
                  aria-pressed={current}
                  aria-label={
                    eligible
                      ? t(
                          `Nommer ${entry.name} chef de salle`,
                          `Make ${entry.name} the room leader`,
                          `Đặt ${entry.name} làm chủ phòng`,
                        )
                      : entry.name
                  }
                  onClick={() => onTransferHost(entry.seat)}
                >
                  <PlayerAvatar
                    seat={entry.seat}
                    look={entry.character}
                    glbId={entry.glbId ?? null}
                  />
                  <strong className="room-leader-name" title={entry.name}>
                    {entry.name}
                  </strong>
                  <small className="room-leader-status">
                    {current && <Icon name="crown" size={12} />}
                    {status}
                  </small>
                </ActionButton>
              </li>
            );
          })}
      </ul>
    </section>
  );
}

/** The seats this screen plays: its own, then the local players sharing it. */
export function deviceSeats(lobby: LobbyState | null, seat: Seat | null) {
  if (seat === null) return [];
  return [
    seat,
    ...(lobby?.seats ?? [])
      .filter((entry) => entry.controller === seat && entry.control !== null)
      .map((entry) => entry.seat),
  ];
}

// Four table places, like the cards of a tabletop lobby. The leader seats a
// bot in an open place or sends it away; any player can seat a friend who
// shares their screen, and every card shows who leads the room.
export function LobbySeats({
  lobby,
  you,
  leader,
  disabled,
  pending,
  onAddBot,
  onCharacter,
  onRemoveBot,
  onBotDifficulty,
  onAddLocal,
  onRemoveLocal,
  onTransferHost,
  onKick,
}: {
  lobby: LobbyState | null;
  you: Seat | null;
  leader: boolean;
  disabled: boolean;
  pending: boolean;
  onCharacter: (
    seat: Seat,
    value: number,
    color: number,
    skill: number,
    glbId?: string | null,
  ) => void;
  onAddBot: (seat: Seat) => void;
  onRemoveBot: (seat: Seat) => void;
  onBotDifficulty: (seat: Seat, difficulty: BotDifficulty) => void;
  onAddLocal: (seat: Seat, name: string) => void;
  onRemoveLocal: (seat: Seat) => void;
  onTransferHost: (seat: Seat) => void;
  onKick?: (seat: Seat) => void;
}) {
  const { t } = useLocale();
  const { reducedMotion } = useDirector();
  const [naming, setNaming] = useState<Seat | null>(null);
  const [localName, setLocalName] = useState("");
  const SEATS = lobby?.seats.map((s) => s.seat) ?? ([0, 1, 2, 3] as const);
  const firstOpen = SEATS.find(
    (seat) => !lobby?.seats.find((entry) => entry.seat === seat)?.control,
  );
  const orderReason = t(
    "Remplissez d’abord la première place libre.",
    "Fill the first open seat first.",
    "Hãy điền ghế trống đầu tiên.",
  );
  function addLocal(event: FormEvent, seat: Seat) {
    event.preventDefault();
    const name = localName.trim();
    if (!name || disabled || seat !== firstOpen) return;
    onAddLocal(seat, name);
    setNaming(null);
    setLocalName("");
  }
  return (
    <ul className="lobby-seats">
      {SEATS.map((seat) => {
        const player = lobby?.seats.find((item) => item.seat === seat);
        const style = {
          "--player-color": PLAYER_COLORS[seat],
        } as CSSProperties;
        if (
          !player?.control &&
          naming === seat &&
          seat === firstOpen &&
          you !== null
        )
          return (
            <li key={seat} className="lobby-seat empty" style={style}>
              <form
                className="seat-local-form"
                onSubmit={(event) => addLocal(event, seat)}
              >
                <label htmlFor={`local-player-${seat}`}>
                  {t(
                    "Joueur sur ce PC",
                    "Player on this PC",
                    "Người chơi trên máy này",
                  )}
                </label>
                <input
                  id={`local-player-${seat}`}
                  value={localName}
                  maxLength={24}
                  // biome-ignore lint/a11y/noAutofocus: the field is the only control of the form the player just opened.
                  autoFocus
                  autoComplete="off"
                  placeholder={t("Son pseudo", "Their nickname", "Biệt danh")}
                  onChange={(event) => setLocalName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setNaming(null);
                  }}
                />
                <div>
                  <ActionButton
                    type="submit"
                    className="button primary"
                    disabled={disabled || !localName.trim()}
                    disabledReason={
                      disabled
                        ? t(
                            "En attente de la connexion au serveur.",
                            "Waiting for the server connection.",
                            "Đang chờ kết nối máy chủ.",
                          )
                        : t(
                            "Saisissez le nom du joueur.",
                            "Enter the player’s name.",
                            "Nhập tên người chơi.",
                          )
                    }
                  >
                    {t("Ajouter", "Add", "Thêm")}
                  </ActionButton>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setNaming(null)}
                  >
                    {t("Annuler", "Cancel", "Hủy")}
                  </button>
                </div>
              </form>
            </li>
          );
        if (!player?.control)
          return (
            <li key={seat} className="lobby-seat empty" style={style}>
              <div className="seat-open">
                {you === null ? (
                  <span className="seat-plus seat-color" aria-hidden="true" />
                ) : (
                  <span className="seat-plus" aria-hidden="true">
                    +
                  </span>
                )}
                <strong>{t("Place libre", "Open seat", "Ghế trống")}</strong>
                {you === null ? (
                  <span>
                    {t(
                      "En attente d’un joueur",
                      "Waiting for a player",
                      "Đang chờ người chơi",
                    )}
                  </span>
                ) : (
                  <div className="seat-choices">
                    {leader && (
                      <ActionButton
                        type="button"
                        className="seat-choice"
                        disabled={disabled || seat !== firstOpen}
                        disabledReason={
                          seat !== firstOpen ? orderReason : undefined
                        }
                        aria-label={t(
                          `Ajouter un bot à la place ${seat + 1}`,
                          `Add a bot to seat ${seat + 1}`,
                          `Thêm máy vào ghế ${seat + 1}`,
                        )}
                        onClick={() => onAddBot(seat)}
                      >
                        <Icon name="bot" size={16} />
                        Bot
                      </ActionButton>
                    )}
                    <ActionButton
                      type="button"
                      className="seat-choice"
                      disabled={disabled || seat !== firstOpen}
                      disabledReason={
                        seat !== firstOpen ? orderReason : undefined
                      }
                      aria-label={t(
                        `Ajouter un joueur sur ce PC à la place ${seat + 1}`,
                        `Add a player on this PC to seat ${seat + 1}`,
                        `Thêm người chơi cùng máy vào ghế ${seat + 1}`,
                      )}
                      onClick={() => {
                        setLocalName("");
                        setNaming(seat);
                      }}
                    >
                      <Icon name="screen" size={16} />
                      {t("Sur ce PC", "On this PC", "Trên máy này")}
                    </ActionButton>
                  </div>
                )}
              </div>
            </li>
          );
        const local = player.controller !== null;
        const controllerName = lobby?.seats.find(
          (entry) => entry.seat === player.controller,
        )?.name;
        const canKick =
          Boolean(onKick) &&
          leader &&
          lobby?.status === "lobby" &&
          player.control === "human" &&
          seat !== you &&
          !(local && player.controller === you);
        const removable =
          ((leader && player.control === "bot") ||
            (local && (leader || player.controller === you))) &&
          !canKick;
        const difficulty =
          player.botDifficulty ?? lobby?.config.botDifficulty ?? "medium";
        const nextDifficulty = nextBotDifficulty(difficulty);
        const currentLevel = botDifficultyName(difficulty);
        const nextLevel = botDifficultyName(nextDifficulty);
        return (
          <li
            key={seat}
            className={`lobby-seat filled ${player.control}`}
            data-local={local || undefined}
            data-seat={seat}
            style={style}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${player.control}-${player.name}`}
                style={{ display: "contents" }}
                initial={
                  reducedMotion ? false : { opacity: 0, scale: 0.88, y: 10 }
                }
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={
                  reducedMotion ? undefined : { opacity: 0, scale: 0.86, y: -6 }
                }
                transition={{ duration: 0.22 }}
              >
                <PlayerAvatar
                  seat={seat}
                  look={player.character}
                  glbId={player.glbId ?? null}
                />
                {player.character !== undefined &&
                  (seat === you ||
                    (local && player.controller === you) ||
                    (leader && player.control === "bot")) && (
                    <ChooseLook
                      seat={seat}
                      value={player.character}
                      disabled={disabled || pending}
                      seats={lobby?.seats ?? []}
                      isDeviceSeat={
                        seat === you || (local && player.controller === you)
                      }
                      save={onCharacter}
                    />
                  )}
                <strong>{player.name}</strong>
                {player.control === "bot" ? (
                  <ActionButton
                    type="button"
                    className="seat-status seat-bot-difficulty"
                    aria-label={t(
                      `${player.name} : Bot · ${currentLevel}. Passer à ${nextLevel}`,
                      `${player.name}: Bot · ${currentLevel}. Switch to ${nextLevel}`,
                      `${player.name}: Máy · ${currentLevel}. Đổi sang ${nextLevel}`,
                    )}
                    disabled={disabled || pending || !leader}
                    disabledReason={
                      !leader
                        ? t(
                            "Seul le chef de salle peut changer le niveau de ce bot.",
                            "Only the room leader can change this bot's level.",
                            "Chỉ chủ phòng được thay đổi cài đặt này.",
                          )
                        : pending
                          ? t(
                              "En attente de confirmation.",
                              "Waiting for confirmation.",
                              "Đang chờ xác nhận.",
                            )
                          : t(
                              "Reconnectez-vous pour changer le niveau de ce bot.",
                              "Reconnect to change this bot's level.",
                              "Kết nối lại để đổi độ khó của máy.",
                            )
                    }
                    onClick={() => onBotDifficulty(seat, nextDifficulty)}
                  >
                    {`Bot · ${currentLevel}`}
                    <Icon name="arrow" size={13} />
                  </ActionButton>
                ) : (
                  <span className="seat-status">
                    {local
                      ? player.controller === you
                        ? t("Sur votre PC", "On your PC", "Trên máy bạn")
                        : t(
                            `Sur le PC de ${controllerName}`,
                            `On ${controllerName}’s PC`,
                            `Trên máy của ${controllerName}`,
                          )
                      : !player.online
                        ? t("Connexion…", "Connecting…", "Đang kết nối…")
                        : seat === you
                          ? t("Vous", "You", "Bạn")
                          : t("En ligne", "Online", "Trực tuyến")}
                  </span>
                )}
                {seat === lobby?.hostSeat && (
                  <span className="host-label">
                    <Icon name="crown" size={13} />
                    {t("Chef", "Leader", "Chủ phòng")}
                  </span>
                )}
                {removable && (
                  <ActionButton
                    type="button"
                    className="seat-remove"
                    disabled={disabled}
                    aria-label={
                      player.control === "bot"
                        ? t(
                            `Retirer le bot ${player.name}`,
                            `Remove bot ${player.name}`,
                            `Xóa máy ${player.name}`,
                          )
                        : t(
                            `Retirer ${player.name}`,
                            `Remove ${player.name}`,
                            `Xóa ${player.name}`,
                          )
                    }
                    onClick={() =>
                      player.control === "bot"
                        ? onRemoveBot(seat)
                        : onRemoveLocal(seat)
                    }
                  >
                    <Icon name="close" size={15} />
                  </ActionButton>
                )}
                {leader &&
                  player.control === "human" &&
                  !local &&
                  seat !== you && (
                    <ActionButton
                      type="button"
                      className="seat-promote"
                      disabled={disabled}
                      aria-label={t(
                        `Nommer ${player.name} chef de salle`,
                        `Make ${player.name} the room leader`,
                        `Đặt ${player.name} làm chủ phòng`,
                      )}
                      onClick={() => onTransferHost(seat)}
                    >
                      <Icon name="crown" size={13} />
                      {t("Nommer chef", "Make leader", "Trao quyền chủ phòng")}
                    </ActionButton>
                  )}
                {canKick && onKick && (
                  <ActionButton
                    type="button"
                    className="seat-kick"
                    disabled={disabled || pending}
                    aria-label={t(
                      `Exclure ${player.name}`,
                      `Kick ${player.name}`,
                      `Kích ${player.name}`,
                    )}
                    onClick={() => onKick(seat)}
                  >
                    <Icon name="close" size={13} />
                    {t("Exclure", "Kick", "Kích")}
                  </ActionButton>
                )}
              </motion.div>
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * People without a place: they asked to enter a locked room, joined during a
 * match or found every place taken. The leader admits or turns them away,
 * and during a match can hand one of them a bot's place.
 */
export function WaitingRoom({
  lobby,
  bots = [],
  leader,
  disabled,
  onAdmit,
  onDeny,
  onReplaceBot,
}: {
  lobby: LobbyState | null;
  /** Server bots still playing the match, whose place someone can take. */
  bots?: readonly { seat: Seat; name: string }[];
  leader: boolean;
  disabled: boolean;
  onAdmit: (member: string) => void;
  onDeny: (member: string) => void;
  onReplaceBot: (member: string, seat: Seat) => void;
}) {
  const { t } = useLocale();
  if (!lobby?.waiting.length) return null;
  return (
    <section className="waiting-room" aria-labelledby="waiting-room-heading">
      <h2 id="waiting-room-heading">
        {t("Salle d’attente", "Waiting room", "Phòng chờ")}
      </h2>
      <ul>
        {lobby.waiting.map((member) => (
          <li key={member.id} data-approved={member.approved}>
            <span className="waiting-name">
              <strong>{member.name}</strong>
              <small>
                {!member.approved
                  ? t("Demande à entrer", "Asks to join", "Xin tham gia")
                  : lobby.status === "lobby"
                    ? t(
                        "Attend une place libre",
                        "Waiting for an open seat",
                        "Chờ ghế trống",
                      )
                    : t(
                        "Attend la prochaine partie",
                        "Waiting for the next game",
                        "Chờ ván tiếp theo",
                      )}
                {!member.online && t(" · absent", " · away", " · vắng mặt")}
              </small>
            </span>
            {leader && (
              <span className="waiting-actions">
                {!member.approved ? (
                  <>
                    <ActionButton
                      type="button"
                      className="button primary"
                      disabled={disabled}
                      aria-label={t(
                        `Accepter ${member.name}`,
                        `Accept ${member.name}`,
                        `Chấp nhận ${member.name}`,
                      )}
                      onClick={() => onAdmit(member.id)}
                    >
                      {t("Accepter", "Accept", "Đồng ý")}
                    </ActionButton>
                    <ActionButton
                      type="button"
                      className="button secondary"
                      disabled={disabled}
                      aria-label={t(
                        `Refuser ${member.name}`,
                        `Decline ${member.name}`,
                        `Từ chối ${member.name}`,
                      )}
                      onClick={() => onDeny(member.id)}
                    >
                      {t("Refuser", "Decline", "Từ chối")}
                    </ActionButton>
                  </>
                ) : (
                  <>
                    {bots.map((bot) => (
                      <ActionButton
                        type="button"
                        key={bot.seat}
                        className="button secondary"
                        disabled={disabled}
                        aria-label={t(
                          `Donner la place de ${bot.name} à ${member.name}`,
                          `Give ${bot.name}’s seat to ${member.name}`,
                          `Nhường ghế của ${bot.name} cho ${member.name}`,
                        )}
                        onClick={() => onReplaceBot(member.id, bot.seat)}
                      >
                        <Icon name="bot" size={15} />
                        {t(
                          `Place de ${bot.name}`,
                          `${bot.name}’s seat`,
                          `Ghế của ${bot.name}`,
                        )}
                      </ActionButton>
                    ))}
                    <ActionButton
                      type="button"
                      className="icon-button"
                      disabled={disabled}
                      aria-label={t(
                        `Retirer ${member.name} de la salle d’attente`,
                        `Remove ${member.name} from the waiting room`,
                        `Xóa ${member.name} khỏi phòng chờ`,
                      )}
                      onClick={() => onDeny(member.id)}
                    >
                      <Icon name="close" size={15} />
                    </ActionButton>
                  </>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RoomLock({
  locked,
  pending,
  disabled,
  onChange,
}: {
  locked: boolean;
  /** A room command awaits its answer. */
  pending: boolean;
  disabled: boolean;
  onChange: (locked: boolean) => void;
}) {
  const { t } = useLocale();
  // The box follows the click at once. The room sends its new lobby before
  // its answer, so once answered the draft gives way to that value, or to the
  // old one if the request was refused.
  const [draft, setDraft] = useState<boolean | null>(null);
  useEffect(() => {
    if (!pending) setDraft(null);
  }, [pending]);
  return (
    <label
      className="checkbox-label room-lock"
      data-disabled-reason={t(
        "En attente de la connexion au serveur.",
        "Waiting for the server connection.",
        "Đang chờ kết nối máy chủ.",
      )}
    >
      <input
        type="checkbox"
        checked={draft ?? locked}
        disabled={disabled}
        onChange={(event) => {
          setDraft(event.target.checked);
          onChange(event.target.checked);
        }}
      />
      <span>
        <strong>
          <Icon name="lock" size={14} />
          {t("Verrouiller la salle", "Lock the room", "Khóa phòng")}
        </strong>
        <small>
          {t(
            "Vous acceptez ou refusez chaque nouvel arrivant.",
            "You accept or decline each newcomer.",
            "Bạn có thể chấp nhận hoặc từ chối từng người xin vào.",
          )}
        </small>
      </span>
    </label>
  );
}

/** What someone sees while they wait for a place instead of playing. */
export function WaitingNotice({
  lobby,
  member,
}: {
  lobby: LobbyState | null;
  member: string | null;
}) {
  const { t } = useLocale();
  const entry = lobby?.waiting.find((candidate) => candidate.id === member);
  const leaderName = lobby?.seats.find(
    (seat) => seat.seat === lobby.hostSeat,
  )?.name;
  return (
    <p className="waiting-notice" role="status">
      <span className="spinner" />
      {!entry?.approved
        ? t(
            `${leaderName ?? "Le chef de salle"} doit accepter votre entrée.`,
            `${leaderName ?? "The room leader"} needs to let you in.`,
            `Cần ${leaderName ?? "The room leader"} cho phép bạn vào.`,
          )
        : lobby?.status === "lobby"
          ? t(
              "Toutes les places sont prises. Vous prendrez la prochaine qui se libère.",
              "Every seat is taken. You will get the next one that opens.",
              "Đã hết ghế. Hãy chờ ghế trống tiếp theo.",
            )
          : t(
              "Vous regardez la partie. Le chef de salle peut vous donner la place d’un bot, sinon vous jouerez à la suivante.",
              "You are watching this game. The room leader can give you a bot’s seat; otherwise you play in the next one.",
              "Bạn đang xem ván chơi. Hãy đợi chủ phòng đưa mọi người về phòng chờ.",
            )}
    </p>
  );
}

/**
 * Ending a match for everyone takes two clicks; leaving finished results
 * takes one.
 */
export function ReturnToLobby({
  finished,
  disabled,
  onConfirm,
}: {
  finished: boolean;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const { t } = useLocale();
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  // The question opens below the fold of the room drawer: bring its answer
  // into view and under the keyboard.
  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);
  if (finished)
    return (
      <ActionButton
        type="button"
        className="button primary"
        disabled={disabled}
        onClick={onConfirm}
      >
        {t("Retour au salon", "Back to the lobby", "Về phòng chờ")}
        <Icon name="arrow" />
      </ActionButton>
    );
  if (!confirming)
    return (
      <ActionButton
        type="button"
        className="button secondary"
        disabled={disabled}
        onClick={() => setConfirming(true)}
      >
        {t(
          "Ramener tout le monde au salon",
          "Bring everyone to the lobby",
          "Đưa tất cả về phòng chờ",
        )}
      </ActionButton>
    );
  return (
    <div className="return-confirm">
      <p>
        {t(
          "La partie en cours s’arrête pour tout le monde. Les places et les réglages restent.",
          "The current game ends for everyone. Seats and settings stay.",
          "Ván chơi sẽ kết thúc với tất cả mọi người. Mọi người trở về phòng chờ.",
        )}
      </p>
      <ActionButton
        ref={confirmRef}
        type="button"
        className="button primary"
        disabled={disabled}
        onClick={() => {
          setConfirming(false);
          onConfirm();
        }}
      >
        {t(
          "Terminer et revenir au salon",
          "End and return to the lobby",
          "Kết thúc và về phòng chờ",
        )}
      </ActionButton>
      <button
        type="button"
        className="text-button"
        onClick={() => setConfirming(false)}
      >
        {t("Continuer la partie", "Keep playing", "Chơi tiếp")}
      </button>
    </div>
  );
}
