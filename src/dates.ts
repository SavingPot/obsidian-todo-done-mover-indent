// Logical-day helpers — pure, no Obsidian imports, unit-testable.

/** Clamps a day-start hour into 0–23; falls back to 3 on invalid input. */
export function normalizeDayStartHour(value: unknown): number {
	const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
	if (!Number.isFinite(n)) return 3;
	return Math.max(0, Math.min(23, Math.trunc(n)));
}

/** Formats a Date as a local YYYY-MM-DD string. */
export function formatDate(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, "0");
	const d = String(date.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

/**
 * Returns the logical day of `date`. With dayStartHour = 3, anything before
 * 03:00 local time counts as the previous day.
 */
export function toLogicalDate(date: Date, dayStartHour: number): string {
	const hour = normalizeDayStartHour(dayStartHour);
	const shifted = new Date(date.getTime());
	if (shifted.getHours() < hour) shifted.setDate(shifted.getDate() - 1);
	return formatDate(shifted);
}
