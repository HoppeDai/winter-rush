self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("push", event => {
    let data = {};

    if (event.data) {
        try {
            data = event.data.json();
        } catch {
            data = { body: event.data.text() };
        }
    }

    const title = data.title || "Winter Rush";

    const options = {
        body: data.body || "You have a new update!",
        icon: "./winter-rush-icon.png",
        badge: "./winter-rush-icon.png",
        tag: data.tag || undefined,
        data: {
            url: data.url || "./dashboard.html"
        }
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

self.addEventListener("notificationclick", event => {
    event.notification.close();

    const scope = new URL(self.registration.scope);
    let target = new URL(
        event.notification.data?.url || "./dashboard.html",
        scope
    );

    if (
        target.origin !== scope.origin ||
        !target.pathname.startsWith(scope.pathname)
    ) {
        target = new URL("./dashboard.html", scope);
    }

    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        });

        for (const client of windows) {
            if (client.url === target.href) {
                return client.focus();
            }
        }

        return self.clients.openWindow(target.href);
    })());
});
