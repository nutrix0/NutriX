/**
 * Inbox links to a support ticket (`/support/tickets/<id>` from the API, or `nutrix://support/tickets/<id>`)
 * → the ticket's id, else null.
 */
export function ticketIdFromLink(link: string | null | undefined): string | null {
  if (!link) return null;
  const m = /^(?:nutrix:\/\/|\/)support\/tickets\/([A-Za-z0-9_-]{1,64})\/?$/.exec(link);
  return m ? m[1]! : null;
}
