import { lazy, Suspense, useRef, useState } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import {
  clearCustomGlb,
  getGlbDisplayName,
  setCustomGlbFile,
  setSeatGlbId,
  useCustomGlbInfo,
  useGlbCatalog,
  useSeatGlbId,
  validateCustomGlbFile,
} from "../scene/glb-registry.js";
import { PLAYER_COLORS } from "./board-display.js";
import {
  Portrait,
  proceduralCharacterNames,
  setFacePhoto,
  useCharacter,
  useFacePhoto,
} from "./Characters.js";
import "./PlayerAvatar.css";

const ModelStage = lazy(() => import("../scene/ModelStage.js"));

async function cropFacePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const size = 192;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D canvas context");
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function WardrobeEditor({
  seat,
  value,
  onChange,
  previewColor,
  glbId,
  onGlbChange,
}: {
  seat: Seat;
  value: number;
  onChange: (value: number) => void;
  previewColor?: string;
  glbId?: string | null;
  onGlbChange?: (glbId: string | null) => void;
}) {
  const { locale, t } = useLocale();
  const [angle, setAngle] = useState(-20);
  const dragX = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const glbFileInputRef = useRef<HTMLInputElement>(null);
  const [glbError, setGlbError] = useState<string | null>(null);
  const facePhoto = useFacePhoto(seat);
  const catalog = useGlbCatalog();
  const activeGlbId = useSeatGlbId(seat, glbId);
  const customGlb = useCustomGlbInfo(seat);
  const look = useCharacter(seat, value);
  const { kind, hat, mood, outfit, tone, hair } = look;
  const badgeColor = previewColor ?? PLAYER_COLORS[seat];
  function clearGlbSelection() {
    setGlbError(null);
    clearCustomGlb(seat);
    if (onGlbChange) {
      onGlbChange(null);
    } else {
      setSeatGlbId(seat, null);
    }
  }
  function selectGlbEntry(id: string) {
    setGlbError(null);
    clearCustomGlb(seat);
    if (onGlbChange) {
      onGlbChange(id);
    } else {
      setSeatGlbId(seat, id);
    }
  }
  const rows = [
    [
      t("Personnage", "Character", "Nhân vật"),
      proceduralCharacterNames(t),
      kind,
      1,
    ],
    [
      t("Chapeau", "Headwear", "Phụ kiện"),
      [
        t("Aucun", "None", "Không mũ"),
        t("Nón lá", "Nón lá", "Nón lá"),
        t("Couronne", "Crown", "Vương miện"),
        t("Bonnet", "Beanie", "Mũ len"),
        t("Bandeau", "Bandana", "Băng đô"),
        t("Aviateur", "Aviator", "Kính ngầu"),
      ],
      hat,
      11,
    ],
    [
      t("Coiffure", "Hairstyle", "Kiểu tóc"),
      [
        t("Défaut", "Default", "Mặc định"),
        t("Court", "Short", "Tóc ngắn"),
        t("Blanc hérissé", "White Spikes", "Tóc Gojo"),
        t("Flamme", "Orange Spikes", "Tóc gai cam"),
        t("Couettes", "Twin-tails", "Tóc 2 chùm"),
        t("Brume", "Mist Long", "Tóc Muichiro"),
        t("Frieren", "Frieren Twin-tails", "Tóc Frieren"),
      ],
      hair,
      10692,
    ],
    [
      t("Tenue", "Outfit", "Trang phục"),
      [
        t("Classique", "Classic", "Mặc định"),
        t("Blouson", "Jacket", "Áo khoác"),
        t("Marin", "Sailor", "Thủy thủ"),
        t("Costume", "Tycoon Suit", "Vest Tỷ Phú"),
        t("Áo dài", "Áo dài", "Áo dài"),
        t("Armure", "Cyber Armor", "Giáp công nghệ"),
        t("Jujutsu", "Jujutsu", "Chú Thuật"),
        t("Pourfendeur", "Slayer", "Diệt Quỷ"),
        t("Mage", "Mage", "Pháp Sư"),
      ],
      outfit,
      198,
    ],
    [
      t("Teint", "Skin tone", "Màu da"),
      [
        t("Défaut", "Default", "Mặc định"),
        t("Clair", "Porcelain", "Trắng sứ"),
        t("Pêche", "Peach", "Tự nhiên"),
        t("Miel", "Honey", "Mật ong"),
        t("Caramel", "Warm Tan", "Nâu ấm"),
        t("Jade", "Mint", "Ngọc bích"),
      ],
      tone,
      1782,
    ],
    [
      t("Expression", "Expression", "Biểu cảm"),
      [
        t("Sourire", "Smile", "Mỉm cười"),
        t("Clin d’œil", "Wink", "Nháy mắt"),
        t("Rire", "Laugh", "Cười tít mắt"),
      ],
      mood,
      66,
    ],
  ] as const;
  return (
    <div className="style-body">
      <div className="style-stage-col">
        <div
          className="style-face"
          style={{
            background: `radial-gradient(circle at 50% 35%, #fffaf0 0%, ${badgeColor}24 100%)`,
            borderColor: `${badgeColor}66`,
          }}
          onPointerDown={(e) => {
            dragX.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (dragX.current === null) return;
            const delta = e.clientX - dragX.current;
            dragX.current = e.clientX;
            setAngle((prev) => prev + delta * 0.9);
          }}
          onPointerUp={() => {
            dragX.current = null;
          }}
          onPointerCancel={() => {
            dragX.current = null;
          }}
        >
          <Suspense
            fallback={<Portrait seat={seat} glbId={activeGlbId} {...look} />}
          >
            <ModelStage
              seat={seat}
              place="Hà Nội"
              angle={angle}
              zoom={1.18}
              look={value}
              color={badgeColor}
              glbId={activeGlbId}
            />
          </Suspense>
          <span className="style-rotate-hint" aria-hidden="true">
            ↻ 360°
          </span>
        </div>
        <button
          type="button"
          className="shuffle-style"
          onClick={() => {
            clearGlbSelection();
            onChange(
              (look.value + 1 + Math.floor(Math.random() * 74843)) % 74844,
            );
          }}
        >
          🎲 {t("Au hasard", "Randomize", "Phối ngẫu nhiên")}
        </button>
      </div>
      <div className="wardrobe-groups">
        <div className="wardrobe-group">
          <span className="wardrobe-label">
            {t("Modèle 3D (.glb)", "3D Model (.glb)", "Mô hình 3D (.glb)")}
          </span>
          <div className="wardrobe-chips">
            <button
              type="button"
              className="wardrobe-chip"
              aria-pressed={activeGlbId === null && customGlb === null}
              onClick={clearGlbSelection}
            >
              {t(
                "Personnage normal",
                "Standard character",
                "Quay về nhân vật thường",
              )}
            </button>
            {catalog.map((entry) => {
              const selected = customGlb === null && activeGlbId === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className="wardrobe-chip"
                  aria-pressed={selected}
                  style={
                    entry.accent && !selected
                      ? { borderColor: entry.accent }
                      : undefined
                  }
                  onClick={() => selectGlbEntry(entry.id)}
                >
                  {getGlbDisplayName(entry, locale)}
                </button>
              );
            })}
            <input
              ref={glbFileInputRef}
              type="file"
              accept=".glb"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                const validation = validateCustomGlbFile(file);
                if (!validation.ok) {
                  setGlbError(
                    validation.reason === "extension"
                      ? t(
                          "Fichier .glb uniquement.",
                          "Please choose a .glb file.",
                          "Chỉ hỗ trợ file đuôi .glb.",
                        )
                      : t(
                          "Taille maximale 25 Mo.",
                          "File must be 25 MB or smaller.",
                          "Dung lượng tối đa 25 MB.",
                        ),
                  );
                  return;
                }
                setGlbError(null);
                setCustomGlbFile(seat, file);
              }}
            />
            <button
              type="button"
              className="wardrobe-chip"
              aria-pressed={customGlb !== null}
              onClick={() => glbFileInputRef.current?.click()}
            >
              📦{" "}
              {t(
                "Tester un .glb local",
                "Try local .glb",
                "Thử file .glb từ máy",
              )}
            </button>
            {customGlb && (
              <button
                type="button"
                className="wardrobe-chip"
                onClick={() => {
                  setGlbError(null);
                  clearCustomGlb(seat);
                }}
              >
                ✕ {customGlb.name}
              </button>
            )}
          </div>
          {glbError && (
            <small style={{ color: "#b91c1c", fontWeight: 700 }}>
              {glbError}
            </small>
          )}
        </div>
        <div className="wardrobe-group">
          <span className="wardrobe-label">
            {t("Photo visage", "Custom face photo", "Ảnh mặt từ máy")}
          </span>
          <div className="wardrobe-chips">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                void cropFacePhoto(file).then((dataUrl) => {
                  setFacePhoto(seat, dataUrl);
                });
              }}
            />
            <button
              type="button"
              className="wardrobe-chip"
              aria-pressed={facePhoto !== null}
              onClick={() => fileInputRef.current?.click()}
            >
              📷 {t("Choisir une photo", "Upload photo", "Chọn ảnh mặt")}
            </button>
            {facePhoto && (
              <button
                type="button"
                className="wardrobe-chip"
                onClick={() => setFacePhoto(seat, null)}
              >
                ✕ {t("Retirer", "Remove", "Xoá ảnh")}
              </button>
            )}
          </div>
        </div>
        {rows.map(([label, options, current, weight]) => (
          <div key={label} className="wardrobe-group">
            <span className="wardrobe-label">{label}</span>
            <div className="wardrobe-chips">
              {options.map((v, i) => (
                <button
                  key={v}
                  type="button"
                  className="wardrobe-chip"
                  aria-pressed={i === current}
                  onClick={() => {
                    clearGlbSelection();
                    onChange(look.value + (i - current) * weight);
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
