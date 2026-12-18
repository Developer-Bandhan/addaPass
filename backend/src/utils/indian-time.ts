/** SQL for the moment today began in India. */
export const TODAY_START_SQL = `(date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')`;

const format = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Example: "2026-12-15 14:30" in Indian time. Excel understands this format. */
export const formatIndianTime = (date: Date): string => format.format(date);
