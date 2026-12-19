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
  const activeTag = t("Actif", "Active", "Kích hoạt");
  const skills: readonly [string, string, string, string][] = [
    [
      t("Livreur zélé", "Hardworking Shipper", "Anh shipper chăm chỉ"),
      passiveTag,
      t(
        "40 k garantis à chaque tour",
        "Guaranteed +40 k on Start",
        "Nhận chắc 40.000 mỗi lần qua Xuất phát",
      ),
      t(
        "Fonctionnement : chaque passage ou arrêt sur Départ donne +40 k automatiquement, sans condition.",
        "How it works: automatically adds +40 k every time you pass or land on Start.",
        "Cách hoạt động: tự động cộng +40.000 mỗi khi đi qua hoặc dừng ở Xuất phát, không phụ thuộc đất đai.",
      ),
    ],
    [
      t("Courtier du quartier", "Neighborhood Land Broker", "Bác cò đất xóm"),
      passiveTag,
      t(
        "28 k + 3 k par propriété (max 48 k)",
        "28 k + 3 k per property (max 48 k)",
        "28.000 + 3.000 mỗi bất động sản (tối đa 48.000)",
      ),
      t(
        "Fonctionnement : plus vous achetez de terrains, plus la prime de Départ augmente automatiquement.",
        "How it works: automatically pays 28 k + 3 k times your owned properties whenever you pass Start.",
        "Cách hoạt động: ôm càng nhiều đất, lương qua Xuất phát càng cao - tự động cộng khi qua Xuất phát.",
      ),
    ],
    [
      t("Coureur matinal", "Morning Jogger", "Ông chạy bộ sáng"),
      passiveTag,
      t(
        "30 k + 4 k par tour (max 48 k)",
        "30 k + 4 k per lap (max 48 k)",
        "30.000 + 4.000 mỗi vòng đã đi (tối đa 48.000)",
      ),
      t(
        "Fonctionnement : plus la partie dure, plus votre prime de Départ augmente à chaque tour.",
        "How it works: automatically pays 30 k + 4 k per lap (including the current one) when passing Start.",
        "Cách hoạt động: chạy càng nhiều vòng, tiền thưởng càng tăng dần (tính cả vòng hiện tại) khi qua Xuất phát.",
      ),
    ],
    [
      t("Chef de chantier", "Heartfelt Builder", "Thầu xây dựng có tâm"),
      passiveTag,
      t(
        "30 k + 4 k par ville bâtie (max 48 k)",
        "30 k + 4 k per built city (max 48 k)",
        "30.000 + 4.000 mỗi thành phố có nhà (tối đa 48.000)",
      ),
      t(
        "Fonctionnement : comptabilise chaque ville avec au moins 1 maison ou hôtel lors du passage sur Départ.",
        "How it works: counts every city where you have built at least 1 house or hotel when passing Start.",
        "Cách hoạt động: xây nhà trên càng nhiều thành phố, mỗi lần qua Xuất phát càng nhận nhiều thưởng.",
      ),
    ],
    [
      t("Vendeuse de riz gluant", "Sticky-rice seller", "Bà bán xôi"),
      passiveTag,
      t(
        "7 % de votre cash au passage (max 70 k)",
        "7% of your cash on Start (max 70 k)",
        "7% tiền mặt đang có khi qua Xuất phát (tối đa 70.000)",
      ),
      t(
        "Fonctionnement : gardez du cash en main avant de passer Départ pour toucher jusqu'à +70 k.",
        "How it works: pays 7% of your current cash automatically on Start - hold cash to maximize it.",
        "Cách hoạt động: tự động tính 7% tiền mặt hiện có lúc qua Xuất phát; giữ nhiều tiền mặt sẽ được thưởng đậm.",
      ),
    ],
    [
      t("Prêteuse", "Loan shark", "Cô chủ nợ"),
      passiveTag,
      t(
        "40 k au passage ; +8 % loyer reçu et payé",
        "40 k on Start; +8% rent collected & paid",
        "40.000 qua Xuất phát; thu thêm 8% và trả thêm 8% tiền thuê",
      ),
      t(
        "Fonctionnement : tout loyer encaissé ou payé est majoré de 8 %. Idéal si vous possédez de gros loyers.",
        "How it works: every rent you collect or pay increases by 8% automatically. Great with expensive cities.",
        "Cách hoạt động: ai ghé đất bạn phải trả thêm 8%, nhưng bạn ghé đất người khác cũng trả thêm 8%.",
      ),
    ],
    [
      t("Dandy dépensier", "Big spender", "Cậu ấm xài sang"),
      passiveTag,
      t(
        "55 k au passage, mais +5 % de loyer payé",
        "55 k on Start, but +5% rent paid",
        "Nhận hẳn 55.000 qua Xuất phát, nhưng trả thêm 5% tiền thuê",
      ),
      t(
        "Fonctionnement : gros salaire de Départ (+55 k) en échange d'un léger surcoût (+5 %) sur vos loyers.",
        "How it works: gives a big +55 k Start bonus every lap, while rents you pay cost 5% more.",
        "Cách hoạt động: mỗi vòng qua Xuất phát nhận cao hơn hẳn (+55.000), đổi lại đi thuê nhà tốn thêm 5%.",
      ),
    ],
    [
      t("Chef de quartier", "Block warden", "Bác tổ trưởng"),
      passiveTag,
      t(
        "-12 % sur vos loyers payés (max -30 k), +15 k au passage",
        "-12% rent paid (up to 30 k off), +15 k on Start",
        "Giảm 12% tiền thuê phải trả (tối đa 30.000), qua Xuất phát +15.000",
      ),
      t(
        "Fonctionnement : réduit automatiquement chaque loyer payé jusqu'à 30 k, idéal pour jouer défensif.",
        "How it works: automatically cuts every rent you owe by 12% (up to 30 k off) with a smaller Start bonus.",
        "Cách hoạt động: tự động giảm 12% mỗi lần bạn trả tiền thuê nhà cho người khác, giúp trụ ván cực bền.",
      ),
    ],
    [
      t("Motard", "Moto driver", "Ông xe ôm"),
      activeTag,
      t(
        "+25 k au passage ; payez 20 k pour +2 cases",
        "+25 k on Start; pay 20 k for +2 steps",
        "25.000 qua Xuất phát; trả 20.000 để đi thêm 2 bước",
      ),
      t(
        "Utilisation : cliquez sur la carte en main AVANT de lancer les dés pour ajouter +2 pas (repos 4 tours).",
        "How to use: click the skill button BEFORE rolling dice to move +2 extra steps (4-round cooldown).",
        "Cách dùng: bấm nút thẻ trên màn hình TRƯỚC khi tung xúc xắc để vọt thêm 2 ô (hồi chiêu 4 vòng).",
      ),
    ],
    [
      t("Pote de comptoir", "Drinking buddy", "Anh thợ nhậu"),
      activeTag,
      t(
        "+25 k au passage ; prenez 30 k au plus riche",
        "+25 k on Start; take 30 k from the richest",
        "25.000 qua Xuất phát; xin 30.000 từ người giàu nhất",
      ),
      t(
        "Utilisation : cliquez AVANT de lancer si un adversaire est plus riche que vous (repos 5 tours).",
        "How to use: activate BEFORE rolling when another player has more cash than you (5-round cooldown).",
        "Cách dùng: bấm TRƯỚC khi tung xúc xắc nếu có người nhiều tiền hơn bạn để lấy 30.000 (hồi chiêu 5 vòng).",
      ),
    ],
    [
      t("Commère", "Gossip", "Chị dâu hóng"),
      activeTag,
      t(
        "+25 k au passage ; -50 % prochain loyer (max 40 k)",
        "+25 k on Start; halve next rent (max 40 k)",
        "25.000 qua Xuất phát; giảm 50% tiền thuê kế tiếp (tối đa 40.000)",
      ),
      t(
        "Utilisation : activez AVANT de lancer quand une zone dangereuse approche (repos 7 tours).",
        "How to use: activate BEFORE rolling to halve the next rent you land on, up to 40 k off (7-round cooldown).",
        "Cách dùng: bật TRƯỚC khi tung xúc xắc khi sắp đi qua khu đắt đỏ để giảm nửa tiền thuê (hồi chiêu 7 vòng).",
      ),
    ],
    [
      t("Entremetteuse", "Matchmaker", "Dì Ba mai mối"),
      activeTag,
      t(
        "+25 k au passage ; +20 k pour vous et le suivant",
        "+25 k on Start; +20 k for you & next player",
        "25.000 qua Xuất phát; bạn và người kế tiếp mỗi người +20.000",
      ),
      t(
        "Utilisation : activez AVANT de lancer pour gagner +20 k tout de suite (repos 4 tours).",
        "How to use: activate BEFORE rolling for instant +20 k cash, also gifting +20 k to the next seat (4-round cooldown).",
        "Cách dùng: bật TRƯỚC khi tung xúc xắc để nhận ngay 20.000 tiền mặt (người kế tiếp cũng được 20.000, hồi 4 vòng).",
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
