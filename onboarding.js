const WinterRushOnboarding = (() => {
    let dialog;
    let index = 0;
    let version = 1;
    let replay = false;
    let busy = false;

    const slides = [
        [
            "❄️",
            "Winter Rush on the go!",
            "Take the competition with you. Log workouts, complete challenges and check standings right from your phone."
        ],
        [
            "📱",
            "Install Winter Rush",
            "iPhone: Open in Safari, tap Share, then Add to Home Screen.<br><br>Android: Open your browser menu and choose Install App or Add to Home Screen."
        ],
        [
            "🔔",
            "Stay in the loop",
            "Get updates when your partner completes a workout, another team overtakes yours, or new challenges become available."
        ],
        [
            "🏉",
            "Ready to Rush?",
            "Enable notifications to stay connected with your partner and team.<br><br>You can customize your alerts anytime in Profile → Settings."
        ]
    ];

    function setBusy(value) {
        busy = value;

        if (dialog) {
            dialog.querySelectorAll("button").forEach(button => {
                button.disabled = value;
            });
        }
    }

    function showMessage(message) {
        if (dialog) {
            dialog.querySelector('[role="status"]').textContent = message;
        }
    }

    async function finish() {
        if (!replay) {
            const { error } = await db.rpc(
                "complete_onboarding",
                { p_version: version }
            );

            if (error) {
                throw new Error(
                    "Could not save your progress. Please try again."
                );
            }
        }

        dialog.close();
        dialog.remove();
        dialog = null;
    }

    async function dismiss() {
        if (busy) return;

        setBusy(true);

        try {
            await finish();
        } catch (error) {
            showMessage(error.message);
        } finally {
            setBusy(false);
        }
    }

    function render() {
        const [emoji, title, body] = slides[index];

        const installed =
            typeof WinterRushNotifications !== "undefined"
            && WinterRushNotifications.isInstalled();

        const supported =
            typeof WinterRushNotifications !== "undefined"
            && WinterRushNotifications.isSupported();

        const slideBody = index === 1 && installed
            ? "Winter Rush is already installed on your device. You're all set!"
            : body;

        const dots = slides.map((_, i) => `
            <span style="
                display:inline-block;
                width:${i === index ? "22px" : "8px"};
                height:8px;
                border-radius:10px;
                background:${i === index ? "#9bd8ff" : "#30465d"};
                margin:0 3px;
            "></span>
        `).join("");

        dialog.innerHTML = `
            <img
                src="./winter-rush-icon.png"
                alt="Winter Rush"
                style="
                    width:65px;
                    height:65px;
                    border-radius:16px;
                    margin-bottom:15px;
                "
            >

            <div style="font-size:42px;margin:8px 0;">
                ${emoji}
            </div>

            <p style="
                color:#9bd8ff;
                font-size:12px;
                letter-spacing:2px;
                font-weight:bold;
            ">
                WHAT'S NEW · ${index + 1} OF 4
            </p>

            <h2 id="wr-intro-title" style="
                color:#ffffff;
                font-size:25px;
                margin:15px 0;
            ">
                ${title}
            </h2>

            <p style="
                color:#c9d7e6;
                line-height:1.6;
                font-size:15px;
                margin-bottom:20px;
            ">
                ${slideBody}
            </p>

            ${index === 2 ? `
                <div style="
                    background:#152438;
                    border:1px solid #30465d;
                    border-radius:12px;
                    padding:14px;
                    text-align:left;
                    margin-bottom:15px;
                ">
                    <div style="
                        color:#9bd8ff;
                        font-size:11px;
                        font-weight:bold;
                        margin-bottom:8px;
                    ">
                        WINTER RUSH · EXAMPLE
                    </div>
                    Your partner completed a workout! 💪
                </div>
            ` : ""}

            ${index === 3 && !supported ? `
                <p style="
                    color:#9bd8ff;
                    font-size:13px;
                    line-height:1.5;
                ">
                    Notifications are not available in this browser.
                    Try installing Winter Rush on your Home Screen.
                </p>
            ` : ""}

            <div style="margin:22px 0;">
                ${dots}
            </div>

            <p role="status" style="
                color:#9bd8ff;
                font-size:13px;
                line-height:1.5;
            "></p>

            <div style="display:grid;gap:10px;">

                <button data-next style="
                    background:#9bd8ff;
                    color:#0d1726;
                    border:0;
                    border-radius:10px;
                    padding:14px;
                    font-size:15px;
                    font-weight:bold;
                    cursor:pointer;
                ">
                    ${index === 3
                        ? supported
                            ? "Enable Notifications"
                            : "Get Started"
                        : "Next"}
                </button>

                ${index > 0
                    ? '<button data-back>Back</button>'
                    : ""}

                <button data-skip>
                    ${index === 3
                        ? "Maybe Later"
                        : "Skip Introduction"}
                </button>

            </div>
        `;

        dialog.querySelectorAll(
            "button:not([data-next])"
        ).forEach(button => {
            button.style.cssText = `
                background:transparent;
                color:#9bd8ff;
                border:0;
                padding:10px;
                font-size:14px;
                cursor:pointer;
            `;
        });

        dialog.querySelector("[data-next]").onclick = async () => {
            if (busy) return;

            if (index < 3) {
                index++;
                render();
                return;
            }

            setBusy(true);

            try {
                if (supported) {
                    await WinterRushNotifications.enable();
                }

                await finish();

            } catch (error) {
                showMessage(
                    error.message || "Unable to enable notifications."
                );
            } finally {
                setBusy(false);
            }
        };

        dialog.querySelector("[data-skip]").onclick = dismiss;

        const back = dialog.querySelector("[data-back]");

        if (back) {
            back.onclick = () => {
                if (busy) return;

                index--;
                render();
            };
        }
    }

    async function show({ force = false } = {}) {
        if (dialog) return;

        const {
            data: { session },
            error: sessionError
        } = await db.auth.getSession();

        if (sessionError || !session) return;

        const { data, error } = await db.rpc(
            "get_onboarding_status"
        );

        if (error) throw error;

        if (!force && !data.show_onboarding) return;

        if (dialog) return;

        replay = force;
        version = data.onboarding_version;
        index = 0;

        if (!document.getElementById("wr-onboarding-style")) {
            const style = document.createElement("style");

            style.id = "wr-onboarding-style";

            style.textContent = `
                #wr-onboarding::backdrop {
                    background:rgba(0,0,0,0.8);
                    backdrop-filter:blur(5px);
                }

                #wr-onboarding button:disabled {
                    opacity:0.5;
                    cursor:wait;
                }
            `;

            document.head.appendChild(style);
        }

        dialog = document.createElement("dialog");
        dialog.id = "wr-onboarding";

        dialog.setAttribute(
            "aria-labelledby",
            "wr-intro-title"
        );

        dialog.style.cssText = `
            box-sizing:border-box;
            width:min(92vw,400px);
            max-height:90vh;
            max-height:90dvh;
            overflow:auto;
            background:#0d1726;
            color:#ffffff;
            border:1px solid #304e68;
            border-radius:20px;
            padding:28px;
            text-align:center;
            font-family:inherit;
            box-shadow:0 20px 60px rgba(0,0,0,0.5);
        `;

        dialog.addEventListener("cancel", event => {
            event.preventDefault();
            dismiss();
        });

        document.body.appendChild(dialog);

        render();
        dialog.showModal();
    }

    return { show };
})();
