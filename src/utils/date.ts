import { format, parseISO } from "date-fns";
import { ar } from "date-fns/locale";

/**
 * Formats an ISO date string or Date object to Arabic like "السبت، 17 مايو"
 * @param dateInput - ISO 8601 date string, Date object, or undefined
 * @returns Formatted Arabic date string
 */
export function formatArabicDate(dateInput: Date | string | undefined): string {
  if (!dateInput) return "";

  // Convert Date object to ISO string if needed
  const isoString =
    dateInput instanceof Date ? dateInput.toISOString() : dateInput;

  const date = parseISO(isoString);
  // Format with placeholder AM/PM
  let formatted = format(date, "EEEE، d MMMM 'الساعة' hh:mm a", { locale: ar });

  // Replace 'AM' and 'PM' with Arabic
  formatted = formatted.replace("AM", "ص").replace("PM", "م");

  return formatted;
}
