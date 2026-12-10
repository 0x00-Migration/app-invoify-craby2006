/**
 * Preserves the clicked day when react-day-picker deselects an already-selected
 * single date by passing `undefined` as the first argument.
 */
export function resolveSelectedDate(
    day: Date | undefined,
    selectedDay?: Date
): Date | undefined {
    return day ?? selectedDay;
}
