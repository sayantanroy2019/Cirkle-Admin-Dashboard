import { describe, it, expect } from 'vitest'
import { splitPhoneInput, previewSummary, modeLabel, sourceLabel } from './pilotUsers'

describe('pilotUsers helpers', () => {
  it('splits pasted numbers on newlines, commas and semicolons, dropping blanks and exact repeats', () => {
    expect(splitPhoneInput('98765 43210\n+91 91234 56789,\n\n98765 43210; 9999999999')).toEqual(['98765 43210', '+91 91234 56789', '9999999999'])
    expect(splitPhoneInput('')).toEqual([])
    expect(splitPhoneInput(null)).toEqual([])
  })

  it('sums up a preview and says whether it can be saved', () => {
    const rows = [
      { status: 'new' }, { status: 'new' }, { status: 'already_listed' }, { status: 'duplicate' },
    ]
    expect(previewSummary(rows)).toEqual({
      counts: { new: 2, already_listed: 1, duplicate: 1, invalid: 0 },
      text: '2 numbers to add · 1 already on the list · 1 repeated',
      canSave: true,
    })
    expect(previewSummary([{ status: 'new' }, { status: 'invalid' }])).toMatchObject({ text: '1 number to add · 1 could not be read', canSave: false })
    expect(previewSummary([{ status: 'already_listed' }])).toMatchObject({ text: '0 numbers to add · 1 already on the list', canSave: false })
  })

  it('labels modes and sources', () => {
    expect(modeLabel('pilot')).toBe('Pilot')
    expect(modeLabel('everyone')).toBe('Everyone')
    expect(modeLabel('odd')).toBe('odd')
    expect(sourceLabel('waitlist')).toBe('From waitlist')
    expect(sourceLabel('admin')).toBe('Added by admin')
  })
})
