/**
 * STAR ARTIST STUDIO — Notification Center & Header Bell Badge Module
 * Pure, testable helpers for unifying customer/admin notifications,
 * computing read/unread badge states, filtering, and rendering the Notification Center UI.
 */

export const NOTIFICATION_FILTERS = ["all", "unread", "read"];
export const FIRESTORE_BATCH_LIMIT = 450;

/**
 * Splits deduplicated notification IDs into Firestore-safe writeBatch chunks (<= 450 ops/batch).
 */
export function chunkNotificationIds(ids = [], chunkSize = FIRESTORE_BATCH_LIMIT) {
  const safeSize = Math.max(1, Math.min(500, Number(chunkSize) || FIRESTORE_BATCH_LIMIT));
  const unique = [
    ...new Set((Array.isArray(ids) ? ids : []).map((x) => String(x || "").trim()).filter(Boolean))
  ];
  const chunks = [];
  for (let i = 0; i < unique.length; i += safeSize) {
    chunks.push(unique.slice(i, i + safeSize));
  }
  return chunks;
}

/**
 * Orchestrates marking all unread user notifications (and verified admin alerts) as read in the
 * database, returning updated local arrays only after database persistence succeeds.
 */
export async function markAllNotificationsInStore({
  uid = "",
  myNotifications = [],
  adminEmailAlerts = [],
  isAdmin = false,
  markAllUserRead,
  markAllAdminRead
} = {}) {
  const cleanUid = String(uid || "").trim();
  const safeUserList = Array.isArray(myNotifications) ? myNotifications : [];
  const safeAdminList = Array.isArray(adminEmailAlerts) ? adminEmailAlerts : [];

  const unreadUserIds = cleanUid
    ? [...new Set(safeUserList.filter((n) => n && n.isRead !== true && n.id).map((n) => String(n.id).trim()).filter(Boolean))]
    : [];
  const unreadAdminIds = isAdmin === true
    ? [...new Set(safeAdminList.filter((a) => a && a.isRead !== true && a.id).map((a) => String(a.id).trim()).filter(Boolean))]
    : [];

  if (!unreadUserIds.length && !unreadAdminIds.length) {
    return {
      updatedCount: 0,
      updatedUserIds: [],
      updatedAdminIds: [],
      nextMyNotifications: safeUserList,
      nextAdminEmailAlerts: safeAdminList
    };
  }

  let updatedUserIds = [];
  let updatedAdminIds = [];

  if (unreadUserIds.length && typeof markAllUserRead === "function") {
    await markAllUserRead(cleanUid, unreadUserIds);
    updatedUserIds = unreadUserIds;
  }

  if (unreadAdminIds.length && typeof markAllAdminRead === "function") {
    await markAllAdminRead(unreadAdminIds);
    updatedAdminIds = unreadAdminIds;
  }

  const userIdSet = new Set(updatedUserIds);
  const adminIdSet = new Set(updatedAdminIds);

  const nextMyNotifications = safeUserList.map((n) =>
    n && userIdSet.has(String(n.id || "").trim()) ? { ...n, isRead: true } : n
  );
  const nextAdminEmailAlerts = safeAdminList.map((a) =>
    a && adminIdSet.has(String(a.id || "").trim()) ? { ...a, isRead: true } : a
  );

  return {
    updatedCount: updatedUserIds.length + updatedAdminIds.length,
    updatedUserIds,
    updatedAdminIds,
    nextMyNotifications,
    nextAdminEmailAlerts
  };
}

function toEpochMs(ts) {
  if (!ts) return 0;
  if (typeof ts === "number" && Number.isFinite(ts)) return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.toDate === "function") return ts.toDate().getTime();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  const parsed = Date.parse(String(ts));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function defaultEscapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Resolves the target in-app route for a notification item so clicking "Open" never dead-ends.
 */
export function resolveNotificationTargetRoute(item = {}, { isAdmin = false } = {}) {
  const explicit = String(item.targetRoute || "").trim().toLowerCase();
  const allowedCustomerRoutes = new Set(["home", "portal", "catalog", "booking", "models", "companies", "network", "gallery"]);
  if (explicit === "admin" && isAdmin) return "admin";
  if (allowedCustomerRoutes.has(explicit)) return explicit;

  const source = String(item.source || "").trim().toLowerCase();
  const type = String(item.type || item.channelType || "").trim().toLowerCase();

  if (source === "admin_alert" || item.recipientRole === "admin") {
    return isAdmin ? "admin" : "portal";
  }
  if (type.includes("model")) return "models";
  if (type.includes("company")) return "companies";
  if (type.includes("hiring") || type.includes("outsource") || type.includes("pro") || type.includes("chat")) {
    return "network";
  }
  if (type.includes("booking") || type.includes("appointment") || type.includes("payment") || type.includes("slot")) {
    return "portal";
  }
  return "portal";
}

/**
 * Normalizes customer notifications (`users/{uid}/notifications`) and optional verified-admin
 * alerts (`adminEmailAlerts`) into a unified, sorted, deduplicated notification feed.
 */
export function buildUnifiedNotifications({
  myNotifications = [],
  adminEmailAlerts = [],
  isAdmin = false
} = {}) {
  const items = [];
  const seenKeys = new Set();

  for (const raw of Array.isArray(myNotifications) ? myNotifications : []) {
    if (!raw || typeof raw !== "object") continue;
    const id = String(raw.id || "").trim();
    if (!id) continue;
    const key = `user:${id}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    items.push({
      id,
      source: "user_notification",
      recipientRole: String(raw.recipientRole || "customer").trim().toLowerCase(),
      type: String(raw.type || raw.channelType || "status_update").trim(),
      status: String(raw.status || "").trim(),
      title: String(raw.title || "Studio Notification").trim(),
      message: String(raw.message || "").trim(),
      relatedId: String(raw.relatedId || raw.bookingId || "").trim(),
      isRead: raw.isRead === true,
      createdAt: raw.createdAt || null,
      createdAtMs: toEpochMs(raw.createdAt || raw.updatedAt),
      targetRoute: resolveNotificationTargetRoute(
        { ...raw, source: "user_notification", recipientRole: "customer" },
        { isAdmin }
      )
    });
  }

  if (isAdmin === true) {
    for (const raw of Array.isArray(adminEmailAlerts) ? adminEmailAlerts : []) {
      if (!raw || typeof raw !== "object") continue;
      const id = String(raw.id || "").trim();
      if (!id) continue;
      const key = `admin:${id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      items.push({
        id,
        source: "admin_alert",
        recipientRole: "admin",
        type: String(raw.type || "admin_alert").trim(),
        status: String(raw.status || "").trim(),
        title: String(raw.subject || "Admin Alert").trim(),
        message: String(raw.summary || raw.errorMessage || "").trim(),
        relatedId: String(raw.recordId || "").trim(),
        isRead: raw.isRead === true,
        createdAt: raw.createdAt || raw.updatedAt || null,
        createdAtMs: toEpochMs(raw.createdAt || raw.updatedAt),
        targetRoute: "admin"
      });
    }
  }

  return items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

/**
 * Counts unread items and returns the formatted badge display metadata.
 */
export function computeNotificationBadgeState(notifications = [], { isAuthenticated = false } = {}) {
  if (!isAuthenticated) {
    return {
      visible: false,
      unreadCount: 0,
      totalCount: 0,
      readState: "read",
      badgeText: "0",
      showBadge: false
    };
  }

  const list = Array.isArray(notifications) ? notifications : [];
  const unreadCount = list.reduce((acc, item) => acc + (item && item.isRead !== true ? 1 : 0), 0);
  const readState = unreadCount > 0 ? "unread" : "read";
  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return {
    visible: true,
    unreadCount,
    totalCount: list.length,
    readState,
    badgeText,
    showBadge: unreadCount > 0
  };
}

/**
 * Synchronizes the header Bell Icon Button (#headerNotificationsBtn) and its
 * Read/Unread Badge (#headerNotificationsBadge) with the current authentication & unread state.
 */
export function syncHeaderNotificationBadge(
  doc,
  { notifications = [], isAuthenticated = false, activeRoute = "", t = (k) => k } = {}
) {
  const badgeState = computeNotificationBadgeState(notifications, { isAuthenticated });
  if (!doc || typeof doc.getElementById !== "function") return badgeState;

  const btn = doc.getElementById("headerNotificationsBtn");
  const badge = doc.getElementById("headerNotificationsBadge");

  if (btn) {
    const visible = badgeState.visible;
    btn.classList?.toggle("hidden", !visible);
    if ("hidden" in btn) btn.hidden = !visible;
    btn.setAttribute?.("aria-hidden", visible ? "false" : "true");
    btn.setAttribute?.("data-read-state", badgeState.readState);
    btn.classList?.toggle("has-unread", badgeState.showBadge);
    btn.classList?.toggle("active", visible && activeRoute === "notifications");

    const label = badgeState.showBadge
      ? String(t("notifHeaderAriaUnread") || "Notifications ({count} unread)").replace(
          "{count}",
          String(badgeState.unreadCount)
        )
      : String(t("notifHeaderAriaAllRead") || "Notifications (all read)");
    btn.setAttribute?.("aria-label", label);
    btn.setAttribute?.("title", label);
  }

  if (badge) {
    badge.textContent = badgeState.badgeText;
    badge.classList?.toggle("hidden", !badgeState.showBadge);
    badge.setAttribute?.("data-unread-count", String(badgeState.unreadCount));
    badge.setAttribute?.("data-read-state", badgeState.readState);
    badge.setAttribute?.("aria-hidden", badgeState.showBadge ? "false" : "true");
  }

  const quickActionsMenu = doc.getElementById("floatingQuickActionsMenu");
  const quickActionsFab = doc.getElementById("quickActionsFabBtn");
  const quickActionsUnreadDot = doc.getElementById("quickActionsUnreadDot");
  const hasUnread = badgeState.visible && badgeState.showBadge;

  if (quickActionsMenu) {
    const prevCount = Number(quickActionsMenu.getAttribute?.("data-unread-count") || 0);
    quickActionsMenu.classList?.toggle("has-unread-notifications", hasUnread);
    quickActionsMenu.setAttribute?.("data-unread-count", String(badgeState.unreadCount));
    if (hasUnread && badgeState.unreadCount > prevCount) {
      quickActionsMenu.setAttribute?.("data-unread-arrived", "true");
    } else if (!hasUnread) {
      quickActionsMenu.removeAttribute?.("data-unread-arrived");
    }
  }

  if (quickActionsFab) {
    quickActionsFab.classList?.toggle("has-unread-notifications", hasUnread);
    quickActionsFab.setAttribute?.("data-unread-count", String(badgeState.unreadCount));
  }

  if (quickActionsUnreadDot) {
    quickActionsUnreadDot.textContent = hasUnread ? badgeState.badgeText : "";
    quickActionsUnreadDot.classList?.toggle("hidden", !hasUnread);
    quickActionsUnreadDot.setAttribute?.("data-unread-count", String(badgeState.unreadCount));
    quickActionsUnreadDot.setAttribute?.("aria-hidden", hasUnread ? "false" : "true");
  }

  return badgeState;
}

/**
 * Filters notifications by "all", "unread", or "read".
 */
export function filterNotificationsList(notifications = [], filter = "all") {
  const list = Array.isArray(notifications) ? notifications : [];
  const cleanFilter = NOTIFICATION_FILTERS.includes(filter) ? filter : "all";
  if (cleanFilter === "unread") return list.filter((n) => n && n.isRead !== true);
  if (cleanFilter === "read") return list.filter((n) => n && n.isRead === true);
  return list;
}

function formatNotificationDateTime(ms, lang = "en") {
  if (!ms || !Number.isFinite(ms)) return "";
  try {
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace("T", " ");
  }
}

/**
 * Renders the Notification Center list markup for #notificationsListContainer.
 */
export function renderNotificationCenterHtml({
  notifications = [],
  filter = "all",
  lang = "en",
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  const filtered = filterNotificationsList(notifications, filter);
  if (!filtered.length) {
    const emptyTitleKey =
      filter === "unread"
        ? "notifEmptyUnreadTitle"
        : filter === "read"
        ? "notifEmptyReadTitle"
        : "notifEmptyAllTitle";
    return `
      <div class="notif-empty-state" role="status">
        <div class="notif-empty-icon" aria-hidden="true">🔔</div>
        <h4>${escapeHtml(t(emptyTitleKey))}</h4>
        <p>${escapeHtml(t("notifEmptyDesc"))}</p>
      </div>
    `;
  }

  return filtered
    .map((item) => {
      const unread = item.isRead !== true;
      const roleLabel =
        item.recipientRole === "admin"
          ? t("notifRoleAdminBadge")
          : t("notifRoleCustomerBadge");
      const statusPill = unread ? t("notifStatusUnread") : t("notifStatusRead");
      const timeLabel = formatNotificationDateTime(item.createdAtMs, lang);
      const relatedChip = item.relatedId
        ? `<span class="notif-meta-chip">${escapeHtml(t("notifRelatedIdLabel"))}: ${escapeHtml(item.relatedId)}</span>`
        : "";
      const markReadBtn = unread
        ? `<button type="button" class="btn-outline btn-sm" data-mark-notif-read="${escapeHtml(item.id)}" data-notif-source="${escapeHtml(item.source)}">${escapeHtml(t("notifMarkReadBtn"))}</button>`
        : "";

      return `
        <article class="notif-card ${unread ? "is-unread" : "is-read"}" data-notif-id="${escapeHtml(item.id)}" data-read-state="${unread ? "unread" : "read"}">
          <div class="notif-card-head">
            <div class="notif-card-badges">
              <span class="notif-state-pill ${unread ? "is-unread" : "is-read"}">${escapeHtml(statusPill)}</span>
              <span class="notif-role-pill">${escapeHtml(roleLabel)}</span>
            </div>
            ${timeLabel ? `<time class="notif-card-time">${escapeHtml(timeLabel)}</time>` : ""}
          </div>
          <h3 class="notif-card-title">${escapeHtml(item.title)}</h3>
          ${item.message ? `<p class="notif-card-message">${escapeHtml(item.message)}</p>` : ""}
          <div class="notif-card-foot">
            <div class="notif-card-meta">${relatedChip}</div>
            <div class="notif-card-actions">
              ${markReadBtn}
              <button type="button" class="btn-gold btn-sm" data-open-notif-route="${escapeHtml(item.targetRoute)}" data-open-notif-id="${escapeHtml(item.id)}" data-notif-source="${escapeHtml(item.source)}">${escapeHtml(t("notifOpenRelatedBtn"))}</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}
