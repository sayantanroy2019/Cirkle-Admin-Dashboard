/**
 * Client-side mirror of the backend's WhatsApp group link rule
 * (src/routes/adminEvents.js, isWhatsAppGroupUrl): only a group INVITE link —
 * https, host chat.whatsapp.com, a bare invite code in the path. Anything
 * else (a wa.me chat link, a phone number, a message link) is not a group.
 * Empty means "no group". The server remains the authority.
 */
const INVITE_RE = /^\/[A-Za-z0-9_-]{8,}\/?$/

export const isWhatsAppGroupUrl = (raw) => {
  const value = String(raw ?? '').trim()
  if (!value) return false
  let url
  try { url = new URL(value) } catch { return false }
  return url.protocol === 'https:' && url.hostname === 'chat.whatsapp.com' && INVITE_RE.test(url.pathname)
}

/** True when a non-empty value is not a group invite link. Empty is fine — it is optional. */
export const isInvalidWhatsAppGroupUrl = (raw) => String(raw ?? '').trim() !== '' && !isWhatsAppGroupUrl(raw)

export const WHATSAPP_GROUP_ERROR = 'Paste the group’s invite link (https://chat.whatsapp.com/…). Get it from the group’s info page → Invite via link.'
