import type { ComponentType, ErrorInfo, ReactNode } from "react";
import { Component, useEffect, useId, useState } from "react";
import { useLocale } from "../i18n.js";
import { loadedPauseMenu, loadPauseMenu } from "../preload.js";
import Icon from "./Icon.js";
import type { PauseMenuProps } from "./PauseMenu.js";
import { handleDialogCancel, useModalDialog } from "./useModalDialog.js";

/**
 * Immediate modal frame shown if PauseMenu's lazy chunk is still loading when
 * opened, so clicks never appear silent while the 3D scene or chunk loads.
 */
export default function PauseMenuLoading({
  settings,
  inGame = false,
  onClose,
}: {
  settings: boolean;
  inGame?: boolean;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const headingId = useId();
  const dialogRef = useModalDialog(true, onClose, { restoreFocus: true });

  return (
    <dialog
      ref={dialogRef}
      className="pause-dialog pause-dialog--loading"
      data-page={settings ? "settings" : "menu"}
      aria-labelledby={headingId}
      aria-busy="true"
      onCancel={handleDialogCancel(onClose)}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
    >
      <header className="toy-plate pause-loading-head">
        <h2 id={headingId} className="stroked">
          {settings
            ? t("Réglages", "Settings", "Cài đặt")
            : t("Menu pause", "Pause menu", "Menu tạm dừng")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={
            inGame
              ? t("Revenir au plateau", "Back to the board", "Trở lại bàn cờ")
              : t("Fermer les réglages", "Close settings", "Đóng cài đặt")
          }
          onClick={onClose}
        >
          <Icon name="close" size={23} />
        </button>
      </header>
      <div className="scene-loading">
        <span className="spinner" />
        {t("Chargement…", "Loading…", "Đang tải…")}
      </div>
    </dialog>
  );
}

function PauseMenuErrorFallback({
  settings,
  inGame,
  onRetry,
  onClose,
}: {
  settings: boolean;
  inGame: boolean;
  onRetry: () => void;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const headingId = useId();
  const dialogRef = useModalDialog(true, onClose, { restoreFocus: true });

  return (
    <dialog
      ref={dialogRef}
      className="pause-dialog pause-dialog--loading"
      data-page={settings ? "settings" : "menu"}
      aria-labelledby={headingId}
      onCancel={handleDialogCancel(onClose)}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
    >
      <header className="toy-plate pause-loading-head">
        <h2 id={headingId} className="stroked">
          {settings
            ? t("Réglages", "Settings", "Cài đặt")
            : t("Menu pause", "Pause menu", "Menu tạm dừng")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={
            inGame
              ? t("Revenir au plateau", "Back to the board", "Trở lại bàn cờ")
              : t("Fermer les réglages", "Close settings", "Đóng cài đặt")
          }
          onClick={onClose}
        >
          <Icon name="close" size={23} />
        </button>
      </header>
      <div className="scene-loading" role="alert">
        <p>
          {t(
            "Impossible de charger ce panneau. Vérifiez votre connexion puis réessayez.",
            "Could not load this panel. Check your connection and try again.",
            "Không thể tải bảng này. Hãy kiểm tra kết nối rồi thử lại.",
          )}
        </p>
        <div className="match-load-error-actions">
          <button type="button" className="button primary" onClick={onRetry}>
            {t("Réessayer", "Retry", "Thử lại")}
          </button>
          <button type="button" className="button secondary" onClick={onClose}>
            {t("Fermer", "Close", "Đóng")}
          </button>
        </div>
      </div>
    </dialog>
  );
}

class PauseMenuErrorBoundary extends Component<
  {
    children: ReactNode;
    resetKey: number;
    settings: boolean;
    inGame: boolean;
    onRetry: () => void;
    onClose: () => void;
  },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(prevProps: { resetKey: number }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled by the retry dialog.
  }
  render() {
    if (this.state.failed) {
      return (
        <PauseMenuErrorFallback
          settings={this.props.settings}
          inGame={this.props.inGame}
          onRetry={() => {
            this.setState({ failed: false });
            this.props.onRetry();
          }}
          onClose={this.props.onClose}
        />
      );
    }
    return this.props.children;
  }
}

function retryPauseChunk(fallbackRetry: () => void) {
  if (typeof window !== "undefined") {
    try {
      window.location.reload();
      return;
    } catch {
      // Fall back to remounting the loader when navigation is unavailable.
    }
  }
  fallbackRetry();
}

function PauseMenuLoader({
  attempt,
  onRetry,
  ...props
}: PauseMenuProps & {
  attempt: number;
  onRetry: () => void;
}) {
  const [PauseMenu, setPauseMenu] =
    useState<ComponentType<PauseMenuProps> | null>(() => loadedPauseMenu());
  const [failed, setFailed] = useState(false);
  const settings = !props.game || props.initialSettingsTab !== undefined;
  const inGame = Boolean(props.game);

  useEffect(() => {
    if (PauseMenu || failed) return;
    let active = true;
    loadPauseMenu().then(
      (mod) => {
        if (active) setPauseMenu(() => mod.default);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [PauseMenu, failed]);

  if (PauseMenu) {
    return (
      <PauseMenuErrorBoundary
        resetKey={attempt}
        settings={settings}
        inGame={inGame}
        onRetry={onRetry}
        onClose={props.onClose}
      >
        <PauseMenu {...props} />
      </PauseMenuErrorBoundary>
    );
  }
  if (failed) {
    return (
      <PauseMenuErrorFallback
        settings={settings}
        inGame={inGame}
        onRetry={() => retryPauseChunk(onRetry)}
        onClose={props.onClose}
      />
    );
  }
  return (
    <PauseMenuLoading
      settings={settings}
      inGame={inGame}
      onClose={props.onClose}
    />
  );
}

/**
 * Lazy PauseMenu loader without Suspense, so resolved imports swap immediately
 * without React's 300 ms Suspense fallback throttle (including when clocks are paused).
 */
export function PauseMenuSlot(props: PauseMenuProps) {
  const [attempt, setAttempt] = useState(0);
  return (
    <PauseMenuLoader
      key={attempt}
      attempt={attempt}
      onRetry={() => setAttempt((key) => key + 1)}
      {...props}
    />
  );
}
