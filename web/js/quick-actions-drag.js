/**
 * STAR ARTIST STUDIO — Movable Lightning (⚡) Floating Quick Actions Controller
 *
 * Pure, device-local drag & viewport clamping utilities so every user can drag
 * the ⚡ Quick Actions FAB anywhere inside safe screen bounds (touch + mouse),
 * persist their own position locally in localStorage (zero impact on other users),
 * automatically stay clear of the mobile bottom navigation bar (Models 18+, Book Shoot, etc.),
 * survive viewport resize/orientation changes, and reset back to default anytime.
 */

export const QUICK_ACTIONS_STORAGE_KEY = "star_artist_quick_actions_position_v1";
export const QUICK_ACTIONS_DRAG_THRESHOLD_PX = 6;
export const QUICK_ACTIONS_EDGE_MARGIN_PX = 12;

function toFiniteNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Computes safe viewport bounds so the floating Lightning button never leaves
 * the visible screen and never covers the top header or mobile bottom navigation.
 */
export function computeQuickActionsBounds({
  viewportWidth = 390,
  viewportHeight = 844,
  fabWidth = 54,
  fabHeight = 54,
  bottomNavHeight = 0,
  topHeaderHeight = 0,
  edgeMargin = QUICK_ACTIONS_EDGE_MARGIN_PX
} = {}) {
  const vw = Math.max(240, toFiniteNumber(viewportWidth, 390));
  const vh = Math.max(240, toFiniteNumber(viewportHeight, 844));
  const fw = Math.max(44, Math.min(vw - edgeMargin * 2, toFiniteNumber(fabWidth, 54)));
  const fh = Math.max(44, Math.min(vh - edgeMargin * 2, toFiniteNumber(fabHeight, 54)));
  const margin = Math.max(8, toFiniteNumber(edgeMargin, QUICK_ACTIONS_EDGE_MARGIN_PX));
  const safeBottomNav = Math.max(0, toFiniteNumber(bottomNavHeight, 0));
  const safeTopHeader = Math.max(0, toFiniteNumber(topHeaderHeight, 0));

  const minX = margin;
  const maxX = Math.max(minX, Math.round(vw - fw - margin));

  const preferredMinY = safeTopHeader > 0 ? Math.min(safeTopHeader + 8, Math.round(vh * 0.28)) : margin;
  const bottomClearance = safeBottomNav > 0 ? safeBottomNav + 14 : Math.max(margin, 24);
  const preferredMaxY = Math.round(vh - fh - bottomClearance);

  // If viewport is very short (e.g. compact mobile landscape), fall back gracefully so button stays visible
  let minY = Math.max(margin, Math.round(preferredMinY));
  let maxY = preferredMaxY;

  if (maxY < minY) {
    minY = margin;
    maxY = Math.max(minY, Math.round(vh - fh - Math.min(bottomClearance, Math.max(margin, vh - fh - margin))));
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    viewportWidth: vw,
    viewportHeight: vh,
    fabWidth: fw,
    fabHeight: fh
  };
}

/**
 * Default safe placement: bottom-right above the mobile bottom navigation (or desktop corner).
 */
export function computeDefaultQuickActionsPosition(metrics = {}) {
  const bounds = computeQuickActionsBounds(metrics);
  return {
    left: bounds.maxX,
    top: bounds.maxY,
    bounds
  };
}

/**
 * Clamps any { left, top } coordinate strictly inside the safe viewport bounds.
 */
export function clampQuickActionsPosition({ left = 0, top = 0 } = {}, metrics = {}) {
  const bounds = computeQuickActionsBounds(metrics);
  const clampedLeft = Math.round(Math.min(bounds.maxX, Math.max(bounds.minX, toFiniteNumber(left, bounds.maxX))));
  const clampedTop = Math.round(Math.min(bounds.maxY, Math.max(bounds.minY, toFiniteNumber(top, bounds.maxY))));
  const spanX = Math.max(1, bounds.maxX - bounds.minX);
  const spanY = Math.max(1, bounds.maxY - bounds.minY);
  const xRatio = bounds.maxX === bounds.minX ? 1 : (clampedLeft - bounds.minX) / spanX;
  const yRatio = bounds.maxY === bounds.minY ? 1 : (clampedTop - bounds.minY) / spanY;

  return {
    left: clampedLeft,
    top: clampedTop,
    xRatio: Math.min(1, Math.max(0, Number(xRatio.toFixed(4)))),
    yRatio: Math.min(1, Math.max(0, Number(yRatio.toFixed(4)))),
    bounds
  };
}

/**
 * Resolves a saved position for the current viewport (preserving relative corner/edge
 * placement across screen resize or portrait/landscape orientation changes).
 */
export function resolveSavedQuickActionsPosition(saved, metrics = {}) {
  if (!saved || typeof saved !== "object") {
    return null;
  }
  const bounds = computeQuickActionsBounds(metrics);
  const hasRatios =
    typeof saved.xRatio === "number" &&
    Number.isFinite(saved.xRatio) &&
    typeof saved.yRatio === "number" &&
    Number.isFinite(saved.yRatio);

  if (hasRatios) {
    const clampedRatioX = Math.min(1, Math.max(0, saved.xRatio));
    const clampedRatioY = Math.min(1, Math.max(0, saved.yRatio));
    const left = bounds.minX + clampedRatioX * (bounds.maxX - bounds.minX);
    const top = bounds.minY + clampedRatioY * (bounds.maxY - bounds.minY);
    return clampQuickActionsPosition({ left, top }, metrics);
  }

  if (typeof saved.left === "number" && typeof saved.top === "number") {
    return clampQuickActionsPosition({ left: saved.left, top: saved.top }, metrics);
  }

  return null;
}

/**
 * Determines which way the floating menu list should open so it never clips off-screen.
 */
export function resolveQuickActionsMenuPlacement({
  left = 0,
  top = 0,
  fabWidth = 54,
  fabHeight = 54,
  viewportWidth = 390,
  viewportHeight = 844
} = {}) {
  const centerX = toFiniteNumber(left, 0) + toFiniteNumber(fabWidth, 54) / 2;
  const centerY = toFiniteNumber(top, 0) + toFiniteNumber(fabHeight, 54) / 2;
  return {
    alignLeft: centerX < toFiniteNumber(viewportWidth, 390) / 2,
    expandDown: centerY < toFiniteNumber(viewportHeight, 844) * 0.42
  };
}

export function loadSavedQuickActionsPosition(storage) {
  try {
    if (!storage || typeof storage.getItem !== "function") return null;
    const raw = storage.getItem(QUICK_ACTIONS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveQuickActionsPosition(storage, position, metrics = {}) {
  try {
    if (!storage || typeof storage.setItem !== "function") return null;
    const clamped = clampQuickActionsPosition(position, metrics);
    const payload = {
      left: clamped.left,
      top: clamped.top,
      xRatio: clamped.xRatio,
      yRatio: clamped.yRatio,
      savedAt: Date.now()
    };
    storage.setItem(QUICK_ACTIONS_STORAGE_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function clearSavedQuickActionsPosition(storage) {
  try {
    if (!storage || typeof storage.removeItem !== "function") return false;
    storage.removeItem(QUICK_ACTIONS_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Attaches touch + mouse dragging, safe viewport clamping, localStorage persistence,
 * orientation/resize adaptation, and Reset-to-Default controls to #floatingQuickActionsMenu.
 */
export function initDraggableQuickActions({
  win = typeof window !== "undefined" ? window : null,
  doc = typeof document !== "undefined" ? document : null,
  storage = typeof localStorage !== "undefined" ? localStorage : null,
  onDragStart = null,
  onPositionReset = null
} = {}) {
  if (!win || !doc) return null;

  const container = doc.getElementById("floatingQuickActionsMenu");
  const fabBtn = doc.getElementById("quickActionsFabBtn");
  const resetBtn = doc.getElementById("quickActionResetPosBtn");
  if (!container || !fabBtn) return null;

  let currentSaved = loadSavedQuickActionsPosition(storage);
  let activePointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let originLeft = 0;
  let originTop = 0;
  let isDragging = false;
  let suppressClickUntil = 0;

  const measureViewportMetrics = () => {
    const vv = win.visualViewport;
    const viewportWidth = Math.round(vv?.width || win.innerWidth || doc.documentElement?.clientWidth || 390);
    const viewportHeight = Math.round(vv?.height || win.innerHeight || doc.documentElement?.clientHeight || 844);

    const fabRect = fabBtn.getBoundingClientRect?.() || { width: 54, height: 54 };
    const fabWidth = Math.max(48, Math.round(fabRect.width || 54));
    const fabHeight = Math.max(48, Math.round(fabRect.height || 54));

    let bottomNavHeight = 0;
    const bottomNav = doc.querySelector(".bottom-nav");
    if (bottomNav) {
      const style = win.getComputedStyle?.(bottomNav);
      if (!style || (style.display !== "none" && style.visibility !== "hidden")) {
        const rect = bottomNav.getBoundingClientRect?.();
        if (rect && rect.height > 0) {
          bottomNavHeight = Math.ceil(rect.height);
        }
      }
    }

    let topHeaderHeight = 0;
    const topHeader = doc.querySelector(".topbar");
    if (topHeader) {
      const rect = topHeader.getBoundingClientRect?.();
      if (rect && rect.height > 0 && rect.bottom > 0) {
        topHeaderHeight = Math.min(Math.ceil(rect.height), 96);
      }
    }

    return {
      viewportWidth,
      viewportHeight,
      fabWidth,
      fabHeight,
      bottomNavHeight,
      topHeaderHeight
    };
  };

  const syncResetButtonVisibility = (hasCustomPos) => {
    container.setAttribute("data-has-custom-pos", hasCustomPos ? "true" : "false");
    if (resetBtn) {
      resetBtn.classList.toggle("hidden", !hasCustomPos);
      resetBtn.hidden = !hasCustomPos;
      resetBtn.setAttribute("aria-hidden", hasCustomPos ? "false" : "true");
    }
  };

  const applyPositionToDom = ({ left, top }, metrics, { hasCustomPos = false } = {}) => {
    container.style.left = `${left}px`;
    container.style.top = `${top}px`;
    container.style.right = "auto";
    container.style.bottom = "auto";
    container.classList.add("is-positioned");

    const placement = resolveQuickActionsMenuPlacement({
      left,
      top,
      fabWidth: metrics.fabWidth,
      fabHeight: metrics.fabHeight,
      viewportWidth: metrics.viewportWidth,
      viewportHeight: metrics.viewportHeight
    });
    container.classList.toggle("align-left", placement.alignLeft);
    container.classList.toggle("expand-down", placement.expandDown);
    syncResetButtonVisibility(hasCustomPos);
  };

  const syncPosition = () => {
    const metrics = measureViewportMetrics();
    if (currentSaved) {
      const resolved = resolveSavedQuickActionsPosition(currentSaved, metrics);
      if (resolved) {
        applyPositionToDom(resolved, metrics, { hasCustomPos: true });
        return resolved;
      }
    }
    const def = computeDefaultQuickActionsPosition(metrics);
    applyPositionToDom(def, metrics, { hasCustomPos: false });
    return def;
  };

  const resetToDefaultPosition = ({ announce = true } = {}) => {
    clearSavedQuickActionsPosition(storage);
    currentSaved = null;
    container.classList.add("is-snapping-reset");
    const pos = syncPosition();
    win.setTimeout?.(() => container.classList.remove("is-snapping-reset"), 320);
    if (announce && typeof onPositionReset === "function") {
      onPositionReset(pos);
    }
    return pos;
  };

  const beginDrag = (clientX, clientY, pointerId = null) => {
    const rect = container.getBoundingClientRect?.();
    const metrics = measureViewportMetrics();
    const fallback = computeDefaultQuickActionsPosition(metrics);
    originLeft = rect && Number.isFinite(rect.left) ? rect.left : fallback.left;
    originTop = rect && Number.isFinite(rect.top) ? rect.top : fallback.top;
    dragStartX = clientX;
    dragStartY = clientY;
    activePointerId = pointerId;
    isDragging = false;
  };

  const moveDrag = (clientX, clientY) => {
    const dx = clientX - dragStartX;
    const dy = clientY - dragStartY;
    if (!isDragging) {
      if (Math.hypot(dx, dy) < QUICK_ACTIONS_DRAG_THRESHOLD_PX) return false;
      isDragging = true;
      container.classList.add("is-dragging");
      fabBtn.classList.add("is-dragging");
      if (typeof onDragStart === "function") {
        onDragStart();
      }
    }

    const metrics = measureViewportMetrics();
    const clamped = clampQuickActionsPosition(
      { left: originLeft + dx, top: originTop + dy },
      metrics
    );
    applyPositionToDom(clamped, metrics, { hasCustomPos: true });
    return true;
  };

  const endDrag = () => {
    if (isDragging) {
      const metrics = measureViewportMetrics();
      const rect = container.getBoundingClientRect?.();
      const finalLeft = rect && Number.isFinite(rect.left) ? rect.left : originLeft;
      const finalTop = rect && Number.isFinite(rect.top) ? rect.top : originTop;
      const saved = saveQuickActionsPosition(storage, { left: finalLeft, top: finalTop }, metrics);
      currentSaved = saved || clampQuickActionsPosition({ left: finalLeft, top: finalTop }, metrics);
      applyPositionToDom(currentSaved, metrics, { hasCustomPos: true });
      suppressClickUntil = Date.now() + 360;
    }
    isDragging = false;
    activePointerId = null;
    container.classList.remove("is-dragging");
    fabBtn.classList.remove("is-dragging");
  };

  // Prevent synthetic click right after a drag gesture finishes
  fabBtn.addEventListener(
    "click",
    (e) => {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  if (typeof win.PointerEvent !== "undefined") {
    fabBtn.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      beginDrag(e.clientX, e.clientY, e.pointerId);
      try {
        fabBtn.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic events
      }
    });

    fabBtn.addEventListener("pointermove", (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const moved = moveDrag(e.clientX, e.clientY);
      if (moved) {
        e.preventDefault();
      }
    });

    const handlePointerFinish = (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      try {
        fabBtn.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore release errors
      }
      endDrag();
    };

    fabBtn.addEventListener("pointerup", handlePointerFinish);
    fabBtn.addEventListener("pointercancel", handlePointerFinish);
  } else {
    // Legacy touch fallback for older mobile browsers without PointerEvent
    fabBtn.addEventListener(
      "touchstart",
      (e) => {
        const touch = e.touches?.[0];
        if (!touch) return;
        beginDrag(touch.clientX, touch.clientY, touch.identifier);
      },
      { passive: true }
    );

    fabBtn.addEventListener(
      "touchmove",
      (e) => {
        if (activePointerId === null) return;
        const touch = Array.from(e.touches || []).find((t) => t.identifier === activePointerId);
        if (!touch) return;
        const moved = moveDrag(touch.clientX, touch.clientY);
        if (moved) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    fabBtn.addEventListener("touchend", () => {
      if (activePointerId === null) return;
      endDrag();
    });
    fabBtn.addEventListener("touchcancel", () => {
      if (activePointerId === null) return;
      endDrag();
    });
  }

  // Re-clamp cleanly on resize, orientation change, and mobile browser toolbar resize
  let resizeRaf = null;
  const scheduleSync = () => {
    if (resizeRaf && typeof win.cancelAnimationFrame === "function") {
      win.cancelAnimationFrame(resizeRaf);
    }
    if (typeof win.requestAnimationFrame === "function") {
      resizeRaf = win.requestAnimationFrame(() => {
        resizeRaf = null;
        syncPosition();
      });
    } else {
      syncPosition();
    }
  };

  win.addEventListener("resize", scheduleSync);
  win.addEventListener("orientationchange", () => {
    scheduleSync();
    win.setTimeout?.(scheduleSync, 220);
  });
  win.visualViewport?.addEventListener?.("resize", scheduleSync);

  // Observe bottom-nav height changes (e.g. when Admin tab adds a 3rd row on mobile)
  const bottomNavEl = doc.querySelector(".bottom-nav");
  if (bottomNavEl && typeof win.ResizeObserver === "function") {
    const navObserver = new win.ResizeObserver(() => scheduleSync());
    navObserver.observe(bottomNavEl);
  }

  // Initial safe placement after layout paints
  scheduleSync();
  win.setTimeout?.(scheduleSync, 150);

  return {
    syncPosition,
    resetToDefaultPosition,
    hasCustomPosition: () => Boolean(currentSaved),
    wasJustDragged: () => Date.now() < suppressClickUntil
  };
}
