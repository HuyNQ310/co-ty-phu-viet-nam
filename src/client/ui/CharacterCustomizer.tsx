import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  APPEARANCE_LIMITS,
  type AppearanceInput,
  applySetPreset,
  CHARACTER_SET_IDS,
  SET_PRESETS,
  type SeatAppearance,
} from "../../shared/character.js";
import type { Seat } from "../../shared/engine/index.js";
import {
  analyzeFaceFile,
  exportBoundedFaceBlob,
  type FaceAdjustments,
  type PreparedFaceSession,
  releaseFaceSession,
  renderFaceToCanvas,
} from "../ai/face-segmenter.js";
import { useLocale } from "../i18n.js";
import {
  getLocalAppearance,
  setDisplayName,
  setLocalAppearance,
  toAppearanceInput,
} from "./character-store.js";
import Icon from "./Icon.js";
import PlayerAvatar from "./PlayerAvatar.js";
import "./CharacterCustomizer.css";

const Stage = lazy(() => import("../scene/ModelStage.js"));

export type CharacterCustomizerCommit = {
  seat: Seat;
  appearance: AppearanceInput;
  faceAction:
    | { kind: "keep" }
    | { kind: "remove" }
    | { kind: "upload"; blob: Blob; dataUrl: string };
};

export default function CharacterCustomizer({
  seat,
  initialAppearance,
  initialFaceSrc,
  playerName,
  onClose,
  onCommit,
}: {
  seat: Seat;
  initialAppearance?: SeatAppearance | AppearanceInput;
  initialFaceSrc?: string | null;
  playerName?: string;
  onClose: () => void;
  onCommit: (commit: CharacterCustomizerCommit) => Promise<void> | void;
}) {
  const { t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const initialLocal = getLocalAppearance(seat);
  const startingLook: AppearanceInput = initialAppearance
    ? {
        set: initialAppearance.set,
        classicId: initialAppearance.classicId,
        height: initialAppearance.height,
        build: initialAppearance.build,
        headScale: initialAppearance.headScale,
        showHeadgear: initialAppearance.showHeadgear,
      }
    : toAppearanceInput(initialLocal);

  const [draft, setDraft] = useState<AppearanceInput>(startingLook);
  const [existingFaceSrc, setExistingFaceSrc] = useState<string | null>(
    initialFaceSrc !== undefined ? initialFaceSrc : initialLocal.faceDataUrl,
  );
  const [faceRemoved, setFaceRemoved] = useState(false);

  const [session, setSession] = useState<PreparedFaceSession | null>(null);
  const [adjustments, setAdjustments] = useState<FaceAdjustments>({
    mode: "ai",
    offsetX: 0,
    offsetY: 0,
    zoom: 1,
    rotationDeg: 0,
  });
  const [liveCutoutPreview, setLiveCutoutPreview] = useState<string | null>(
    null,
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoStatus, setPhotoStatus] = useState<string | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
  }, []);

  // Release backing canvas memory when session changes, clears, or modal unmounts.
  useEffect(() => {
    return () => {
      releaseFaceSession(session);
    };
  }, [session]);

  // Re-render live face cutout whenever photo adjustments change.
  useEffect(() => {
    if (!session) {
      setLiveCutoutPreview(null);
      return;
    }
    const canvas = renderFaceToCanvas(session, adjustments, 160);
    setLiveCutoutPreview(canvas.toDataURL("image/png"));
  }, [session, adjustments]);

  const activeFaceSrc = faceRemoved
    ? null
    : (liveCutoutPreview ?? existingFaceSrc);

  const preset = SET_PRESETS[draft.set];
  const isDefaultProportions =
    draft.height === preset.height &&
    draft.build === preset.build &&
    draft.headScale === preset.headScale;

  const classicKind = draft.classicId % 4;
  const classicHat = Math.floor(draft.classicId / 4) % 4;
  const classicMood = Math.floor(draft.classicId / 16);

  function updateClassic(kind: number, hat: number, mood: number) {
    setDraft((prev) => ({
      ...prev,
      set: "classic",
      classicId: kind + hat * 4 + mood * 16,
      showHeadgear: hat > 0,
    }));
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setAnalyzing(true);
    setPhotoStatus(null);
    setFaceRemoved(false);
    try {
      const prepared = await analyzeFaceFile(file);
      if (!mountedRef.current) {
        releaseFaceSession(prepared);
        return;
      }
      setSession(prepared);
      setAdjustments(prepared.defaultAdjustments);
      if (prepared.fallbackReason === "no-face") {
        setPhotoStatus(
          t(
            "Aucun visage net détecté : recadrage ovale activé.",
            "No clear face detected: switched to Oval crop.",
            "Không nhận diện rõ khuôn mặt: đã chuyển sang cắt Oval.",
          ),
        );
      } else if (prepared.fallbackReason === "runtime-error") {
        setPhotoStatus(
          t(
            "Détourage IA indisponible : recadrage ovale activé.",
            "AI cutout unavailable: switched to Oval crop.",
            "AI tách nền tạm không khả dụng: dùng cắt Oval.",
          ),
        );
      }
    } catch {
      setPhotoStatus(
        t(
          "Impossible de lire cette image.",
          "Could not load this image file.",
          "Không đọc được tệp ảnh này.",
        ),
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function clearFace() {
    setSession(null);
    setLiveCutoutPreview(null);
    setExistingFaceSrc(null);
    setFaceRemoved(true);
    setPhotoStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleApply() {
    if (analyzing || saving) return;
    setSaving(true);
    try {
      let faceAction: CharacterCustomizerCommit["faceAction"] = {
        kind: "keep",
      };
      if (faceRemoved) {
        faceAction = { kind: "remove" };
        setLocalAppearance(seat, { ...draft, faceDataUrl: null });
      } else if (session) {
        const exported = await exportBoundedFaceBlob(session, adjustments);
        faceAction = {
          kind: "upload",
          blob: exported.blob,
          dataUrl: exported.dataUrl,
        };
        setLocalAppearance(seat, { ...draft, faceDataUrl: exported.dataUrl });
      } else {
        setLocalAppearance(seat, draft);
      }
      await onCommit({ seat, appearance: draft, faceAction });
      dialogRef.current?.close();
    } catch {
      setPhotoStatus(
        t(
          "Image trop lourde après compression. Essayez de réduire le zoom.",
          "Image remained over 32 KB. Try adjusting crop or choosing another photo.",
          "Ảnh vẫn vượt quá 32 KB sau nén. Hãy thử thu nhỏ hoặc chọn ảnh khác.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  const title = playerName
    ? t(
        `Personnage · ${playerName}`,
        `Character · ${playerName}`,
        `Nhân vật · ${playerName}`,
      )
    : t(
        "Personnaliser le personnage",
        "Customize character",
        "Tùy chỉnh nhân vật",
      );

  return (
    <dialog
      ref={dialogRef}
      className="character-customizer"
      aria-label={title}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) dialogRef.current?.close();
      }}
    >
      <header className="customizer-header">
        <div className="customizer-title-wrap">
          <PlayerAvatar
            seat={seat}
            appearance={draft}
            faceSrc={activeFaceSrc}
          />
          <div>
            <h2>{title}</h2>
            <p className="customizer-stats">
              {`${setDisplayName(draft.set, t)} · ${draft.height}% · ${draft.build}% · ${draft.headScale}%`}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="icon-button customizer-close"
          aria-label={t("Fermer", "Close", "Đóng")}
          disabled={saving}
          onClick={() => dialogRef.current?.close()}
        >
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="customizer-body">
        {/* Left column: 3D Live Stage + Face Cutout Controls */}
        <div className="customizer-stage-col">
          <div className="customizer-stage-box" data-testid="customizer-stage">
            <Suspense
              fallback={
                <div className="scene-loading">
                  <span className="spinner" />
                </div>
              }
            >
              <Stage
                seat={seat}
                appearance={draft}
                faceSrc={activeFaceSrc}
                interactive
              />
            </Suspense>
            <span className="customizer-drag-hint" aria-hidden="true">
              {t(
                "↔ Glisser pour pivoter 360°",
                "↔ Drag to spin 360°",
                "↔ Kéo để xoay 360°",
              )}
            </span>
          </div>

          <div className="customizer-face-card">
            <div className="customizer-face-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                id="customizer-face-file"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
              <button
                type="button"
                className="button secondary customizer-upload-btn"
                disabled={analyzing || saving}
                onClick={() => fileInputRef.current?.click()}
              >
                {analyzing
                  ? t("Analyse IA…", "Cutting face…", "Đang tách mặt AI…")
                  : activeFaceSrc
                    ? t("Changer photo", "Change photo", "Đổi ảnh mặt")
                    : t("Importer photo", "Upload face photo", "Ghép ảnh mặt")}
              </button>
              {activeFaceSrc && (
                <button
                  type="button"
                  className="text-button customizer-clear-face"
                  disabled={analyzing || saving}
                  onClick={clearFace}
                >
                  {t("Retirer", "Remove", "Xóa ảnh")}
                </button>
              )}
            </div>

            {session && (
              <div className="customizer-face-tools">
                <div className="customizer-mode-row">
                  <button
                    type="button"
                    aria-pressed={adjustments.mode === "ai"}
                    disabled={!session.aiAvailable}
                    onClick={() =>
                      setAdjustments((prev) => ({ ...prev, mode: "ai" }))
                    }
                  >
                    {t("Détourage IA", "AI Cutout", "AI Tách nền")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={adjustments.mode === "oval"}
                    onClick={() =>
                      setAdjustments((prev) => ({ ...prev, mode: "oval" }))
                    }
                  >
                    {t("Ovale manuel", "Oval Crop", "Cắt tay Oval")}
                  </button>
                </div>
                <div className="customizer-face-sliders">
                  <label>
                    <span>{t("X", "Pan X", "Ngang")}</span>
                    <input
                      type="range"
                      min="-0.35"
                      max="0.35"
                      step="0.01"
                      value={adjustments.offsetX}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          offsetX: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span>{t("Y", "Pan Y", "Dọc")}</span>
                    <input
                      type="range"
                      min="-0.35"
                      max="0.35"
                      step="0.01"
                      value={adjustments.offsetY}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          offsetY: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span>{t("Zoom", "Zoom", "Phóng")}</span>
                    <input
                      type="range"
                      min="0.7"
                      max="2.2"
                      step="0.02"
                      value={adjustments.zoom}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          zoom: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span>{t("Rotation", "Rotate", "Xoay")}</span>
                    <input
                      type="range"
                      min="-20"
                      max="20"
                      step="1"
                      value={adjustments.rotationDeg}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          rotationDeg: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
            )}

            {photoStatus && (
              <p className="customizer-face-note" role="status">
                {photoStatus}
              </p>
            )}
          </div>
        </div>

        {/* Right column: 1-tap Set Tabs + Proportions + Headgear */}
        <div className="customizer-controls-col">
          <div className="customizer-section">
            <span className="customizer-label">
              {t("Tenue / Personnage", "Character Set", "Bộ nhân vật")}
            </span>
            <div className="customizer-set-tabs">
              {CHARACTER_SET_IDS.map((setId) => {
                const selected = draft.set === setId;
                return (
                  <button
                    key={setId}
                    type="button"
                    aria-pressed={selected}
                    data-set-id={setId}
                    className={`customizer-set-chip${selected ? " active" : ""}`}
                    onClick={() =>
                      setDraft((prev) => applySetPreset(prev, setId))
                    }
                  >
                    {setDisplayName(setId, t)}
                  </button>
                );
              })}
            </div>
          </div>

          {draft.set === "classic" && (
            <div className="customizer-classic-grid">
              <label>
                {t("Style", "Figure", "Kiểu dáng")}
                <select
                  value={classicKind}
                  onChange={(e) =>
                    updateClassic(
                      Number(e.target.value),
                      classicHat,
                      classicMood,
                    )
                  }
                >
                  {[
                    t("Voyageur", "Traveller", "Du khách"),
                    t("Chat", "Cat", "Mèo"),
                    t("Lapin", "Rabbit", "Thỏ"),
                    t("Ours", "Bear", "Gấu"),
                  ].map((label, idx) => (
                    <option key={label} value={idx}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Chapeau", "Hat", "Mũ")}
                <select
                  value={classicHat}
                  onChange={(e) =>
                    updateClassic(
                      classicKind,
                      Number(e.target.value),
                      classicMood,
                    )
                  }
                >
                  {[
                    t("Aucun", "None", "Không mũ"),
                    t("Nón lá", "Nón lá", "Nón lá"),
                    t("Couronne", "Crown", "Vương miện"),
                    t("Bonnet", "Beanie", "Mũ len"),
                  ].map((label, idx) => (
                    <option key={label} value={idx}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Expression", "Mood", "Biểu cảm")}
                <select
                  value={classicMood}
                  onChange={(e) =>
                    updateClassic(
                      classicKind,
                      classicHat,
                      Number(e.target.value),
                    )
                  }
                >
                  {[
                    t("Sourire", "Smile", "Mỉm cười"),
                    t("Clin d’œil", "Wink", "Nháy mắt"),
                    t("Rire", "Laugh", "Cười tít"),
                  ].map((label, idx) => (
                    <option key={label} value={idx}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="customizer-section">
            <div className="customizer-section-head">
              <span className="customizer-label">
                {t("Proportions 3D", "Body proportions", "Tỉ lệ cơ thể 3D")}
              </span>
              <button
                type="button"
                className="text-button customizer-reset-btn"
                disabled={isDefaultProportions}
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    height: preset.height,
                    build: preset.build,
                    headScale: preset.headScale,
                  }))
                }
              >
                {t("Par défaut", "Default", "Mặc định")}
              </button>
            </div>

            <div className="customizer-sliders">
              <label className="customizer-slider-row">
                <span>
                  {t("Taille", "Height", "Chiều cao")}
                  <strong>{draft.height}%</strong>
                </span>
                <input
                  type="range"
                  aria-label={t("Taille", "Height", "Chiều cao")}
                  min={APPEARANCE_LIMITS.height.min}
                  max={APPEARANCE_LIMITS.height.max}
                  value={draft.height}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      height: Number(e.target.value),
                    }))
                  }
                />
              </label>

              <label className="customizer-slider-row">
                <span>
                  {t("Corpulence", "Build", "Thân hình")}
                  <strong>{draft.build}%</strong>
                </span>
                <input
                  type="range"
                  aria-label={t("Corpulence", "Build", "Thân hình")}
                  min={APPEARANCE_LIMITS.build.min}
                  max={APPEARANCE_LIMITS.build.max}
                  value={draft.build}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      build: Number(e.target.value),
                    }))
                  }
                />
              </label>

              <label className="customizer-slider-row">
                <span>
                  {t("Taille tête", "Head size", "Cỡ đầu")}
                  <strong>{draft.headScale}%</strong>
                </span>
                <input
                  type="range"
                  aria-label={t("Taille tête", "Head size", "Cỡ đầu")}
                  min={APPEARANCE_LIMITS.headScale.min}
                  max={APPEARANCE_LIMITS.headScale.max}
                  value={draft.headScale}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      headScale: Number(e.target.value),
                    }))
                  }
                />
              </label>
            </div>
          </div>

          <label className="checkbox-label customizer-headgear-toggle">
            <input
              type="checkbox"
              checked={draft.showHeadgear}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  showHeadgear: e.target.checked,
                }))
              }
            />
            <span>
              {t(
                "Afficher l’accessoire de tête",
                "Show headgear accessory",
                "Hiện phụ kiện đầu (mũ, sừng, chong chóng)",
              )}
            </span>
          </label>
        </div>
      </div>

      <footer className="customizer-footer">
        <button
          type="button"
          className="button secondary"
          disabled={saving}
          onClick={() => dialogRef.current?.close()}
        >
          {t("Annuler", "Cancel", "Hủy")}
        </button>
        <button
          type="button"
          className="button primary"
          disabled={analyzing || saving}
          onClick={() => void handleApply()}
        >
          {saving
            ? t("Enregistrement…", "Saving…", "Đang lưu…")
            : t("Appliquer", "Apply", "Áp dụng")}
        </button>
      </footer>
    </dialog>
  );
}
