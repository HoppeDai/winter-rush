const WinterRushNotifications = (() => {
    const VAPID_PUBLIC_KEY = "BPn4b3ig23uidNwp0A1fpip6zoGxN0j0ptAWZmdfJ8Om37P4AFFTsAw3olLhfyVo4QiHYM7CwPpxLUDQVDLAhNI";

    function isInstalled() {
        return window.matchMedia("(display-mode: standalone)").matches
            || window.navigator.standalone === true;
    }

    function isSupported() {
        return "serviceWorker" in navigator
            && "PushManager" in window
            && "Notification" in window;
    }

    function decodeKey(value) {
        const padding = "=".repeat((4 - value.length % 4) % 4);
        const base64 = (value + padding)
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        return Uint8Array.from(
            atob(base64),
            character => character.charCodeAt(0)
        );
    }

    async function initialize() {
        if (!("serviceWorker" in navigator)) {
            return null;
        }

        return navigator.serviceWorker.register("./sw.js");
    }

    async function getPreferences() {
        const { data, error } = await db.rpc(
            "get_notification_preferences"
        );

        if (error) throw error;
        return data;
    }

    async function savePreferences(preferences) {
        const { data, error } = await db.rpc(
            "save_notification_preferences",
            { p_preferences: preferences }
        );

        if (error) throw error;
        return data;
    }

    async function enable() {
        if (!isSupported()) {
            throw new Error(
                "Install Winter Rush on your Home Screen to enable notifications."
            );
        }

        if (VAPID_PUBLIC_KEY === "PASTE_YOUR_PUBLIC_KEY_HERE") {
            throw new Error("Notification key is not configured.");
        }

        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
            throw new Error("Notification permission was not granted.");
        }

        await initialize();

        const registration = await navigator.serviceWorker.ready;

        let subscription =
            await registration.pushManager.getSubscription();

        if (!subscription) {
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: decodeKey(VAPID_PUBLIC_KEY)
            });
        }

        const details = subscription.toJSON();

        const { data, error } = await db.rpc(
            "register_push_subscription",
            {
                p_endpoint: details.endpoint,
                p_p256dh: details.keys.p256dh,
                p_auth_secret: details.keys.auth,
                p_device_name: navigator.userAgent.slice(0, 100)
            }
        );

        if (error) throw error;
        return data;
    }

    async function disable() {
        if (!("serviceWorker" in navigator)) return;

        const registration =
            await navigator.serviceWorker.getRegistration();

        if (!registration) return;

        const subscription =
            await registration.pushManager.getSubscription();

        if (!subscription) return;

        const { error } = await db.rpc(
            "unregister_push_subscription",
            { p_endpoint: subscription.endpoint }
        );

        if (error) throw error;

        await subscription.unsubscribe();
    }

    async function getDeviceStatus() {
        if (!isSupported()) {
            return {
                supported: false,
                installed: isInstalled(),
                subscribed: false
            };
        }

        const registration =
            await navigator.serviceWorker.getRegistration();

        const subscription = registration
            ? await registration.pushManager.getSubscription()
            : null;

        return {
            supported: true,
            installed: isInstalled(),
            permission: Notification.permission,
            subscribed: Boolean(subscription)
        };
    }

    async function logout() {
    await disable();

    const { error } = await db.auth.signOut();

    if (error) throw error;

    sessionStorage.removeItem("guestMode");
    window.location.href = "./login.html";
}

return {
    initialize,
    isInstalled,
    isSupported,
    getPreferences,
    savePreferences,
    enable,
    disable,
    getDeviceStatus,
    logout
};
})();
