export const SUPPORT_HISTORY_DAYS = 3;
const retentionMs = SUPPORT_HISTORY_DAYS * 24 * 60 * 60 * 1000;
export function retainedSupportMessages<T extends {createdAt: string}>(messages: T[], now = Date.now()): T[] {
  return messages.filter(message => Date.parse(message.createdAt) > now - retentionMs);
}
