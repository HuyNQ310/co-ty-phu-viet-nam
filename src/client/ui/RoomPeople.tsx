import type { CSSProperties, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import type { BotDifficulty, Seat } from "../../shared/engine/index.js";
import type { LobbyState } from "../../shared/protocol/index.js";
import { useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import { PALETTE, PLAYER_COLORS } from "./board-display.js";
import { botDifficultyName, nextBotDifficulty } from "./bot-display.js";
import { WardrobeEditor } from "./Characters.js";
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
}: {
  seats: LobbyState["seats"];
  seat: Seat;
  value: number;
  disabled: boolean;
  save: (seat: Seat, value: number, color: number, skill: number) => void;
}) {
  const { t } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(value);
  const current = seats.find((s) => s.seat === seat)?.color ?? seat;
  const [color, setColor] = useState<number>(current);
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
  const names = [
    t("Voyageur", "Traveller", "Du khách"),
    t("Chat", "Cat", "Mèo"),
    t("Lapin", "Rabbit", "Thỏ"),
    t("Ours", "Bear", "Gấu"),
    t("Dragon", "Dino", "Khủng long"),
    t("Robot", "Cyber Bot", "Người máy"),
    t("Héros", "Boy", "Nam"),
    t("Idole", "Girl", "Nữ"),
    t("Gojo", "Gojo", "Gojo"),
    t("Muichiro", "Muichiro", "Muichiro"),
    t("Frieren", "Frieren", "Frieren"),
  ];
  const selected = seats.find((s) => s.seat === seat)?.skill ?? 0;
  const [skill, setSkill] = useState(selected);
  const [cards, setCards] = useState(false);
  const title = t("Cartes de talent", "Skill cards", "Thẻ kỹ năng");
  const passiveTag = t("Passif", "Passive", "Thụ động");
  const skills: readonly [string, string, string, string][] = [
    [
      t("Livreur zélé", "Hardworking Shipper", "Anh shipper chăm chỉ"),
      passiveTag,
      t(
        "+40k au passage sur Départ",
        "+40k salary on Start",
        "+40k lương qua Xuất phát",
      ),
      t(
        "Ajouté automatiquement à chaque passage ou arrêt sur la case Départ.",
        "Automatically added whenever you pass or land on Start.",
        "Tự động cộng mỗi khi đi qua hoặc dừng tại ô Xuất phát.",
      ),
    ],
    [
      t("Courtier du quartier", "Land Broker", "Bác cò đất xóm"),
      passiveTag,
      t(
        "Départ : +28k à +48k selon vos terrains",
        "Start bonus: +28k to +48k by properties",
        "Lương qua Xuất phát: +28k đến +48k",
      ),
      t(
        "Ajoute +3k par propriété possédée lors du passage sur Départ (max +48k).",
        "Gains +3k per owned property when passing Start (up to +48k).",
        "Tăng +3k cho mỗi bất động sản bạn sở hữu khi qua Xuất phát (tối đa +48k).",
      ),
    ],
    [
      t("Coureur matinal", "Morning Jogger", "Ông chạy bộ sáng"),
      passiveTag,
      t(
        "Départ : +34k à +48k selon le tour",
        "Start bonus: +34k to +48k by lap",
        "Lương qua Xuất phát: +34k đến +48k",
      ),
      t(
        "Augmente de +4k par tour joué à chaque passage sur Départ (max +48k).",
        "Gains +4k per completed lap on Start (reaches +48k max at lap 5).",
        "Tăng +4k sau mỗi vòng chơi khi qua Xuất phát (tối đa +48k từ vòng 5).",
      ),
    ],
    [
      t("Chef de chantier", "Master Builder", "Thầu xây dựng có tâm"),
      passiveTag,
      t(
        "Départ : +30k à +48k selon vos villes bâties",
        "Start bonus: +30k to +48k by built cities",
        "Lương qua Xuất phát: +30k đến +48k",
      ),
      t(
        "Ajoute +4k par ville équipée d'au moins une maison ou un hôtel (max +48k).",
        "Gains +4k for each city with at least one house or hotel (up to +48k).",
        "Tăng +4k cho mỗi thành phố đã xây nhà hoặc khách sạn (tối đa +48k).",
      ),
    ],
    [
      t("Vendeuse de riz gluant", "Sticky-rice Seller", "Bà bán xôi"),
      passiveTag,
      t(
        "Départ : +7% de votre cash (max +70k)",
        "Start bonus: +7% of cash (max +70k)",
        "Thưởng Xuất phát: +7% tiền mặt (tối đa +70k)",
      ),
      t(
        "Calcule automatiquement 7% de votre trésorerie au passage sur Départ.",
        "Automatically pays 7% of your current cash whenever you pass Start.",
        "Tự động cộng thêm 7% lượng tiền mặt đang giữ mỗi khi qua Xuất phát.",
      ),
    ],
    [
      t("Prêteuse", "Loan Shark", "Cô chủ nợ"),
      passiveTag,
      t(
        "+40k Départ · +8% loyer reçu et payé",
        "+40k Start · +8% rent collected & paid",
        "+40k Xuất phát · +8% tiền thuê thu & trả",
      ),
      t(
        "Majore de 8% tous les loyers que vous encaissez et ceux que vous payez.",
        "Increases both the rent you collect and the rent you pay by 8%.",
        "Tăng 8% tiền thuê khi thu của đối thủ lẫn khi bạn phải trả.",
      ),
    ],
    [
      t("Dandy dépensier", "Big Spender", "Cậu ấm xài sang"),
      passiveTag,
      t(
        "+55k Départ · +5% loyer payé",
        "+55k Start · +5% rent paid",
        "+55k Xuất phát · +5% tiền thuê phải trả",
      ),
      t(
        "Offre un gros bonus de départ en échange d'un surcoût de 5% sur vos loyers.",
        "Grants a higher Start bonus while increasing rents you pay by 5%.",
        "Nhận lương vòng cao hơn, đổi lại tiền thuê nhà phải trả tăng 5%.",
      ),
    ],
    [
      t("Chef de quartier", "Block Warden", "Bác tổ trưởng"),
      passiveTag,
      t(
        "+15k Départ · -12% loyer payé (max -30k)",
        "+15k Start · -12% rent paid (max -30k)",
        "+15k Xuất phát · Giảm 12% tiền thuê phải trả",
      ),
      t(
        "Réduit automatiquement chaque loyer payé de 12%, jusqu'à 30k économisés.",
        "Automatically reduces every rent you owe by 12%, up to 30k off.",
        "Tự động giảm 12% mỗi lần bạn trả tiền thuê (giảm tối đa 30k).",
      ),
    ],
    [
      t("Motard", "Moto Driver", "Ông xe ôm"),
      t("Actif · 4 tours", "Active · 4t CD", "Chủ động · Hồi 4 vòng"),
      t(
        "+25k Départ · Payez 20k pour +2 cases",
        "+25k Start · Pay 20k for +2 steps",
        "+25k Xuất phát · Trả 20k đi thêm +2 ô",
      ),
      t(
        "À activer avant de lancer les dés pour ajouter +2 cases à votre jet.",
        "Activate before rolling dice to add +2 steps to your roll.",
        "Kích hoạt trước khi tung xúc xắc để tăng tổng bước đi thêm 2 ô.",
      ),
    ],
    [
      t("Pote de comptoir", "Drinking Buddy", "Anh thợ nhậu"),
      t("Actif · 5 tours", "Active · 5t CD", "Chủ động · Hồi 5 vòng"),
      t(
        "+25k Départ · Prenez 30k au plus riche",
        "+25k Start · Take 30k from richest",
        "+25k Xuất phát · Thu 30k từ người giàu nhất",
      ),
      t(
        "À activer avant le jet si un adversaire possède plus de cash que vous.",
        "Activate before rolling if another player holds more cash than you.",
        "Kích hoạt trước khi tung xúc xắc khi có đối thủ nhiều tiền mặt hơn bạn.",
      ),
    ],
    [
      t("Commère", "Gossip", "Chị dâu hóng"),
      t("Actif · 7 tours", "Active · 7t CD", "Chủ động · Hồi 7 vòng"),
      t(
        "+25k Départ · -50% prochain loyer (max -40k)",
        "+25k Start · Halve next rent (max -40k)",
        "+25k Xuất phát · Giảm 50% tiền thuê kế tiếp",
      ),
      t(
        "À activer avant de lancer les dés pour diviser par deux votre prochain loyer.",
        "Activate before rolling to halve the next rent you pay (up to 40k off).",
        "Kích hoạt trước khi tung xúc xắc để giảm nửa tiền thuê kế tiếp (tối đa 40k).",
      ),
    ],
    [
      t("Entremetteuse", "Matchmaker", "Dì Ba mai mối"),
      t("Actif · 4 tours", "Active · 4t CD", "Chủ động · Hồi 4 vòng"),
      t(
        "+25k Départ · +20k pour vous et le suivant",
        "+25k Start · +20k for you & next seat",
        "+25k Xuất phát · +20k cho bạn và người kế tiếp",
      ),
      t(
        "À activer avant le jet pour recevoir +20k et en offrir +20k au joueur suivant.",
        "Activate before rolling to gain +20k cash and grant +20k to the next player.",
        "Kích hoạt trước khi tung xúc xắc để cả hai cùng nhận ngay 20k.",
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
          ref.current?.showModal();
        }}
      >
        {names[value % 11]} · {t("Couleur", "Color", "Màu")} ✎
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
              {t(
                "Bonus au départ",
                "Bonus when passing Start",
                "Thưởng khi qua Xuất phát",
              )}
            </h3>
            <p>
              {t(
                "Un choix par joueur, doublons permis.",
                "Pick one card. Duplicates allowed.",
                "Chọn 1 thẻ. Có thể chọn trùng với người khác.",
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
              save(seat, draft, color, skill);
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
                  <PlayerAvatar seat={entry.seat} />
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
  ) => void;
  onAddBot: (seat: Seat) => void;
  onRemoveBot: (seat: Seat) => void;
  onBotDifficulty: (seat: Seat, difficulty: BotDifficulty) => void;
  onAddLocal: (seat: Seat, name: string) => void;
  onRemoveLocal: (seat: Seat) => void;
  onTransferHost: (seat: Seat) => void;
}) {
  const { t } = useLocale();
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
        const removable =
          (leader && player.control === "bot") ||
          (local && (leader || player.controller === you));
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
            <PlayerAvatar seat={seat} look={player.character} />
            {player.character !== undefined &&
              (seat === you ||
                (local && player.controller === you) ||
                (leader && player.control === "bot")) && (
                <ChooseLook
                  seat={seat}
                  value={player.character}
                  disabled={disabled || pending}
                  seats={lobby?.seats ?? []}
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
            {leader && player.control === "human" && !local && seat !== you && (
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
