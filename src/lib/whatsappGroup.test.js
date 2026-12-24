import { describe, it, expect } from 'vitest'
import { isWhatsAppGroupUrl, isInvalidWhatsAppGroupUrl } from './whatsappGroup'

describe('whatsappGroup helpers', () => {
  it('accepts a group invite link, with or without a trailing slash, and nothing else', () => {
    expect(isWhatsAppGroupUrl('https://chat.whatsapp.com/Kx9bT2pQrS7LmN4vWy8Zab')).toBe(true)
    expect(isWhatsAppGroupUrl('  https://chat.whatsapp.com/Kx9bT2pQrS7LmN4vWy8Zab/  ')).toBe(true)
    for (const bad of [
      'http://chat.whatsapp.com/Kx9bT2pQrS7LmN4vWy8Zab',   // not https
      'https://wa.me/919876543210',                        // a chat with one person
      'https://chat.whatsapp.com/',                        // no invite code
      'https://evil.example.com/chat.whatsapp.com/abc',    // wrong host
      'chat.whatsapp.com/Kx9bT2pQrS7LmN4vWy8Zab',          // no scheme
      'Kx9bT2pQrS7LmN4vWy8Zab',
    ]) expect(isWhatsAppGroupUrl(bad), bad).toBe(false)
  })

  it('treats empty as fine and a wrong value as invalid', () => {
    expect(isInvalidWhatsAppGroupUrl('')).toBe(false)
    expect(isInvalidWhatsAppGroupUrl('   ')).toBe(false)
    expect(isInvalidWhatsAppGroupUrl(null)).toBe(false)
    expect(isInvalidWhatsAppGroupUrl('https://wa.me/919876543210')).toBe(true)
  })
})
