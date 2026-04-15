"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateAlertRules = evaluateAlertRules;
function evaluateAlertRules({ rules, previousSnapshot, nextSnapshot, state, occurredAt }) {
    let nextState = state;
    const events = [];
    for (const rule of rules) {
        const outcome = rule.evaluate({
            previousSnapshot,
            nextSnapshot,
            state: nextState,
            occurredAt
        });
        if (!outcome) {
            continue;
        }
        if (outcome.state !== undefined) {
            nextState = outcome.state;
        }
        if (outcome.events && outcome.events.length > 0) {
            events.push(...outcome.events);
        }
    }
    return {
        events,
        state: nextState
    };
}
