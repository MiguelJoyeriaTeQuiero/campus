/* The worker keeps delivery receipts only. Campus pages and API responses stay online. */
const receiptCache = "tq-invitation-receipts-v1";
const receiptURL = new URL("/_tq/invitation-receipts", self.location.origin).href;
const gameId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let delivery = Promise.resolve();

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

async function getJSON(path, options = {}) {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store", ...options });
  return response.ok ? response.json() : null;
}

async function deliver() {
  const sub = await self.registration.pushManager.getSubscription();
  if (!sub) return;
  const status = await getJSON("/api/game/push/status", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  });
  if (!status?.subscribed) return;
  const feed = await getJSON("/api/game/invitations");
  if (!Array.isArray(feed?.invitations)) return;
  const invites = feed.invitations.filter(i => i.canJoin && !i.joined && gameId.test(i.sessionId));
  const cache = await caches.open(receiptCache);
  const previous = await cache.match(receiptURL);
  const saved = previous ? await previous.json() : [];
  const currentIds = new Set(invites.map(i => i.sessionId));
  const seen = new Set(saved.filter(id => currentIds.has(id)));
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) client.postMessage({ type: "tq-invitations-updated" });

  for (const invitation of invites) {
    if (seen.has(invitation.sessionId)) continue;
    await self.registration.showNotification("TQ en directo", {
      body: "Personas te invita a «" + invitation.title + "». Toca para entrar.",
      tag: "tq-game-" + invitation.sessionId,
      icon: "/marca/campus-192.png", lang: "es",
      data: { sessionId: invitation.sessionId },
    });
    seen.add(invitation.sessionId);
  }
  await cache.put(receiptURL, new Response(JSON.stringify([...seen])));
}

self.addEventListener("push", event => {
  // Serialize signals when Personas opens two rooms in quick succession.
  delivery = delivery.catch(() => {}).then(deliver);
  event.waitUntil(delivery);
});

self.addEventListener("message", event => {
  if (event.data?.type !== "tq-clear-invitations") return;
  delivery = delivery.catch(() => {}).then(async () => {
    const alerts = await self.registration.getNotifications();
    for (const alert of alerts) if (alert.tag.startsWith("tq-game-")) alert.close();
    await caches.delete(receiptCache);
  });
  event.waitUntil(delivery);
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const id = event.notification.data?.sessionId;
  const url = new URL(gameId.test(id) ? "/directo/jugar/" + id : "/directo", self.location.origin);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find(client => client.url === url.href);
    if (existing) await existing.focus();
    else await self.clients.openWindow(url.href);
  })());
});
