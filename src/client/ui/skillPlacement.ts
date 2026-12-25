// A phone can move the world notice to the bottom, outside the header stack.
export function placeSkill(layer: HTMLElement) {
  const shell = layer.closest(".game-shell");
  if (!shell) return;
  const controls = shell.querySelectorAll<HTMLElement>(
    ".game-tools,.match-topbar,.world-notice,.turn-strip",
  );
  const place = () => {
    const compact = window.matchMedia("(max-width: 1050px)").matches;
    let bottom = 0;
    for (const control of controls) {
      if (!compact && control.classList.contains("world-notice")) continue;
      const r = control.getBoundingClientRect();
      if (r.height && r.top < window.innerHeight / 2)
        bottom = Math.max(bottom, r.bottom);
    }
    if (
      window.matchMedia("(max-width:1050px) and (orientation:portrait)").matches
    ) {
      bottom = Math.max(
        bottom,
        shell.querySelector(".player-roster")?.getBoundingClientRect().bottom ??
          0,
      );
    }
    layer.style.setProperty("--skill-top", `${Math.ceil(bottom) + 12}px`);
  };
  place();
  const observer = new ResizeObserver(place);
  for (const control of controls) observer.observe(control);
  window.addEventListener("resize", place);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", place);
  };
}
