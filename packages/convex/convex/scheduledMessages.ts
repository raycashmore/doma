/**
 * The one switch for the Telegram messages Doma sends on its own: briefings, forwarded-email
 * reminders and spending insights. Each job reads it when it runs, because briefing slots are
 * scheduled ahead. Replies to a person's own Telegram message do not read it.
 */
export function scheduledMessagesPaused() {
  return process.env.SCHEDULED_TELEGRAM_MESSAGES !== 'on';
}
