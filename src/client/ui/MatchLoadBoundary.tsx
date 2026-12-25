import type { ErrorInfo, ReactNode } from "react";
import { Component } from "react";
import { translate as t, useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";

function MatchLoadFallback({
  leaving,
  onRetry,
  onLeave,
}: {
  leaving: boolean;
  onRetry: () => void;
  onLeave: () => void;
}) {
  useLocale();
  return (
    <div className="match-load-error" role="alert">
      <div className="match-load-error-card">
        <h2>
          {t(
            "Impossible de charger la partie",
            "Could not load the match",
            "Không thể tải màn chơi",
          )}
        </h2>
        <p>
          {t(
            "Une ressource de la partie n’a pas pu être téléchargée. Vérifiez votre connexion puis réessayez.",
            "A match resource could not be downloaded. Check your connection and try again.",
            "Không thể tải tài nguyên trận đấu. Hãy kiểm tra kết nối rồi thử lại.",
          )}
        </p>
        <div className="match-load-error-actions">
          <button type="button" className="button primary" onClick={onRetry}>
            {t("Réessayer", "Retry", "Thử lại")}
          </button>
          <ActionButton
            type="button"
            className="button secondary"
            disabled={leaving}
            disabledReason={t(
              "Vous quittez la salle. Veuillez patienter.",
              "You are leaving the room. Please wait.",
              "Đang rời phòng. Vui lòng đợi.",
            )}
            onClick={onLeave}
          >
            {t("Quitter la salle", "Leave the room", "Rời phòng")}
          </ActionButton>
        </div>
      </div>
    </div>
  );
}

export default class MatchLoadBoundary extends Component<
  {
    children: ReactNode;
    resetKey: string;
    leaving: boolean;
    onRetry: () => void;
    onLeave: () => void;
  },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled by the retry UI.
  }
  render() {
    if (this.state.failed) {
      return (
        <MatchLoadFallback
          leaving={this.props.leaving}
          onRetry={() => {
            this.setState({ failed: false });
            this.props.onRetry();
          }}
          onLeave={this.props.onLeave}
        />
      );
    }
    return this.props.children;
  }
}
