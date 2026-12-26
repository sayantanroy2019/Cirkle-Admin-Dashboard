import { describe, it, expect } from 'vitest'
import { emptyEventForm, eventToForm, validateEventForm, formToCreatePayload, changedEventFields } from './eventForm'

// The event form's cashback rule (WALLETSHOPS.md decision 17, 26 Dec 2026):
// how it maps, validates, and reaches the PATCH only when it changed.

const apiEvent = {
  name: 'Sunset Rooftop Social', organizerId: null, categoryId: 'club', cityId: 'del',
  startsAt: '2027-01-16T12:30:00.000Z', endsAt: null, targetGroupSize: 4, eventType: 'open',
  venueName: null, venueAddress: null, description: null,
  requireFacebook: false, requireInstagram: false, requireLinkedin: false,
  googleFormUrl: null, whatsappGroupUrl: null, whosGoingMin: 0, platformFeePaise: 0,
  cashback: { type: 'percent', percent: 10 },
}

describe('eventForm cashback', () => {
  it('starts empty and maps an event\'s rule into the two strings', () => {
    expect(emptyEventForm()).toMatchObject({ cashbackType: '', cashbackAmount: '' })
    expect(eventToForm(apiEvent)).toMatchObject({ cashbackType: 'percent', cashbackAmount: '10' })
    expect(eventToForm({ ...apiEvent, cashback: { type: 'flat', amountPaise: 5000 } })).toMatchObject({ cashbackType: 'flat', cashbackAmount: '50' })
    expect(eventToForm({ ...apiEvent, cashback: null })).toMatchObject({ cashbackType: '', cashbackAmount: '' })
  })

  it('validates the amount for the chosen kind and says nothing when there is no cashback', () => {
    const form = eventToForm(apiEvent)
    expect(validateEventForm(form, { requireAll: false, enforceFutureStart: false }).cashbackAmount).toBeUndefined()
    expect(validateEventForm({ ...form, cashbackAmount: '250' }, { requireAll: false, enforceFutureStart: false }).cashbackAmount).toMatch(/whole percent/)
    expect(validateEventForm({ ...form, cashbackType: 'flat', cashbackAmount: '0' }, { requireAll: false, enforceFutureStart: false }).cashbackAmount).toMatch(/₹ amount/)
    expect(validateEventForm({ ...form, cashbackType: '', cashbackAmount: 'garbage' }, { requireAll: false, enforceFutureStart: false }).cashbackAmount).toBeUndefined()
  })

  it('sends the rule in API shape, or null for none', () => {
    expect(formToCreatePayload(eventToForm(apiEvent)).cashback).toEqual({ type: 'percent', percent: 10 })
    expect(formToCreatePayload({ ...eventToForm(apiEvent), cashbackType: 'flat', cashbackAmount: '50' }).cashback).toEqual({ type: 'flat', amountPaise: 5000 })
    expect(formToCreatePayload({ ...eventToForm(apiEvent), cashbackType: '' }).cashback).toBeNull()
  })

  it('an unchanged rule is not a change; a changed or cleared one is', () => {
    const form = eventToForm(apiEvent)
    expect(changedEventFields(form, apiEvent)).toEqual({})
    expect(changedEventFields({ ...form, cashbackAmount: '15' }, apiEvent)).toEqual({ cashback: { type: 'percent', percent: 15 } })
    expect(changedEventFields({ ...form, cashbackType: 'flat', cashbackAmount: '50' }, apiEvent)).toEqual({ cashback: { type: 'flat', amountPaise: 5000 } })
    expect(changedEventFields({ ...form, cashbackType: '' }, apiEvent)).toEqual({ cashback: null })
    const none = { ...apiEvent, cashback: null }
    expect(changedEventFields(eventToForm(none), none)).toEqual({})
    expect(changedEventFields({ ...eventToForm(none), cashbackType: 'percent', cashbackAmount: '5' }, none)).toEqual({ cashback: { type: 'percent', percent: 5 } })
  })
})
