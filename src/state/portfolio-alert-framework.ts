export type AlertRuleEvaluationInput<TSnapshot, TState> = {
	previousSnapshot: TSnapshot;
	nextSnapshot: TSnapshot;
	state: TState;
	occurredAt: string;
};

export type AlertRuleEvaluationOutcome<TEvent, TState> = {
	events?: TEvent[];
	state?: TState;
} | null;

export type AlertRule<TSnapshot, TState, TEvent> = {
	id: string;
	evaluate: (input: AlertRuleEvaluationInput<TSnapshot, TState>) => AlertRuleEvaluationOutcome<TEvent, TState>;
};

export function evaluateAlertRules<TSnapshot, TState, TEvent>({
	rules,
	previousSnapshot,
	nextSnapshot,
	state,
	occurredAt
}: {
	rules: Array<AlertRule<TSnapshot, TState, TEvent>>;
	previousSnapshot: TSnapshot;
	nextSnapshot: TSnapshot;
	state: TState;
	occurredAt: string;
}) {
	let nextState = state;
	const events: TEvent[] = [];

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