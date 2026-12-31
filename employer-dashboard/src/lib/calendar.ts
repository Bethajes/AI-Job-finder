/** Opens a filled-in event in Google Calendar. Nobody typed how long it takes, so it is an hour. */
export function googleCalendarLink(event: {
  title: string;
  start: string;
  place?: string | null;
}): string {
  const start = new Date(event.start);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const compact = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const parameters = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${compact(start)}/${compact(end)}`,
    location: event.place ?? '',
  });
  return `https://calendar.google.com/calendar/render?${parameters}`;
}
