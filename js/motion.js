const APPLE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function supportsViewTransitions() {
  return typeof document.startViewTransition === "function";
}

export function markEnter(rootEl) {
  const panel = rootEl?.firstElementChild;
  if (!panel || prefersReducedMotion() || supportsViewTransitions()) return;
  panel.classList.add("is-enter");
}

export async function withViewTransition(kind, update) {
  const root = document.documentElement;
  root.dataset.vt = kind;

  if (prefersReducedMotion() || !supportsViewTransitions()) {
    update();
    root.dataset.vt = "";
    return;
  }

  root.classList.add("is-animating");
  try {
    const transition = document.startViewTransition(() => {
      update();
    });
    await transition.finished;
  } catch {
    update();
  } finally {
    root.classList.remove("is-animating");
    root.dataset.vt = "";
  }
}

export { APPLE_EASE };
