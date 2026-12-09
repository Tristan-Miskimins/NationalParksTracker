/** Annual pass reminder: passes are valid through the last day of the month they were bought. */
export function passStatus(expiry?: string) {
  if (!expiry) return null;
  const [y, m] = expiry.split('-').map(Number);
  const end = new Date(y, m, 0, 23, 59); // last day of month
  const daysLeft = Math.ceil((+end - Date.now()) / 864e5);
  return { end, daysLeft, expired: daysLeft < 0, soon: daysLeft >= 0 && daysLeft <= 30 };
}

/** Downloadable calendar event that reminds you 2 weeks before the pass runs out. */
export function passIcs(expiry: string) {
  const s = passStatus(expiry)!;
  const d = (dt: Date) => dt.toISOString().slice(0, 10).replace(/-/g, '');
  const remind = new Date(+s.end - 14 * 864e5);
  const next = new Date(+remind + 864e5);
  const body = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Park Passport//EN',
    'BEGIN:VEVENT',
    `UID:pass-${expiry}@park-passport`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(remind)}`,
    `DTEND;VALUE=DATE:${d(next)}`,
    'SUMMARY:Renew your America the Beautiful pass',
    `DESCRIPTION:Your annual national parks pass expires ${s.end.toDateString()}.`,
    'BEGIN:VALARM', 'TRIGGER:PT9H', 'ACTION:DISPLAY', 'DESCRIPTION:Park pass expires in 2 weeks', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return new Blob([body], { type: 'text/calendar' });
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
