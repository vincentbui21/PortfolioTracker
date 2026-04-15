"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const portfolio_alert_framework_1 = require("./portfolio-alert-framework");
const thresholdRule = {
    id: "threshold",
    evaluate: ({ previousSnapshot, nextSnapshot, state }) => {
        if (state.fired) {
            return { state };
        }
        if (previousSnapshot.value < 10 && nextSnapshot.value >= 10) {
            return {
                events: [{ kind: "threshold", message: "crossed" }],
                state: { fired: true }
            };
        }
        return { state };
    }
};
(function runAlertFrameworkSpecs() {
    const firstPass = (0, portfolio_alert_framework_1.evaluateAlertRules)({
        rules: [thresholdRule],
        previousSnapshot: { value: 5 },
        nextSnapshot: { value: 12 },
        state: { fired: false },
        occurredAt: "2026-04-15T00:00:00.000Z"
    });
    if (firstPass.events.length !== 1) {
        throw new Error("Expected one alert event when threshold is crossed.");
    }
    if (!firstPass.state.fired) {
        throw new Error("Expected rule state to be updated after event emission.");
    }
    const secondPass = (0, portfolio_alert_framework_1.evaluateAlertRules)({
        rules: [thresholdRule],
        previousSnapshot: { value: 12 },
        nextSnapshot: { value: 18 },
        state: firstPass.state,
        occurredAt: "2026-04-15T00:01:00.000Z"
    });
    if (secondPass.events.length !== 0) {
        throw new Error("Expected no additional events after the rule has already fired.");
    }
})();
