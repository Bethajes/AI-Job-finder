/** Opens a filled-in event in Google Calendar. Nobody said how long it takes, so it is an hour. */
export function googleCalendarLink(event: {
  title: string;
  start: string;
  place: string | null;
}): string {
  const start = new Date(event.start);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const compact = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const parameters = {
    action: 'TEMPLATE',
    text: event.title,
    dates: `${compact(start)}/${compact(end)}`,
    location: event.place ?? '',
  };
  const query = Object.entries(parameters)
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');
  return `https://calendar.google.com/calendar/render?${query}`;
}
