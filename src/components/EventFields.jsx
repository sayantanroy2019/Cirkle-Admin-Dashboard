import Field from './Field'
import Select from './Select'
import Textarea from './Textarea'
import Checkbox from './Checkbox'
import { EVENT_TYPE_OPTIONS, SOCIAL_REQUIREMENTS } from '../lib/eventForm'
import { CASHBACK_TYPE_OPTIONS, cashbackAmountLabel } from '../lib/cashbackRule'

/**
 * The event field set, shared by create and edit so the two can't diverge.
 *
 * `setField('name')(e)` updates one key; the parent owns the state.
 * `setChecked('requireInstagram')(e)` does the same for the boolean flags,
 * which read `e.target.checked` rather than `e.target.value`.
 */
export default function EventFields({
  form,
  setField,
  setChecked,
  errors = {},
  options,
  disabled = false,
  // True while the trip has departures: its start and end are derived from
  // the dates, and the backend refuses to change the category or the type.
  datesDerived = false,
}) {
  return (
    <div className="space-y-5">
      <Field
        label="Event name"
        value={form.name}
        onChange={setField('name')}
        error={errors.name}
        disabled={disabled}
        placeholder="Sunidhi Chauhan Live"
        autoComplete="off"
      />

      <Select
        label="Organizer"
        value={form.organizerId}
        onChange={setField('organizerId')}
        error={errors.organizerId}
        options={options.organizerOptions(form.organizerId)}
        placeholder="Unassigned"
        hint="The organizer who runs this event. Once assigned, it appears in their dashboard."
        disabled={disabled}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label="Category"
          value={form.categoryId}
          onChange={setField('categoryId')}
          error={errors.categoryId}
          options={options.categories}
          placeholder="Choose a category"
          hint={datesDerived ? 'Fixed while the trip has departures.' : undefined}
          disabled={disabled || datesDerived}
        />
        <Select
          label="City"
          value={form.cityId}
          onChange={setField('cityId')}
          error={errors.cityId}
          options={options.cities}
          placeholder="Choose a city"
          disabled={disabled}
        />
      </div>

      {datesDerived ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-gray-50/50 px-4 py-3 text-sm text-gray-600">
          This trip leaves on several dates, so its start and end come from the departures below — the
          first date it leaves and the last date it returns.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Starts at"
            type="datetime-local"
            value={form.startsAt}
            onChange={setField('startsAt')}
            error={errors.startsAt}
            disabled={disabled}
          />
          <Field
            label="Ends at"
            type="datetime-local"
            value={form.endsAt}
            onChange={setField('endsAt')}
            error={errors.endsAt}
            hint="Optional."
            disabled={disabled}
          />
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Target group size"
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          value={form.targetGroupSize}
          onChange={setField('targetGroupSize')}
          error={errors.targetGroupSize}
          hint="How many people a booking group aims for."
          disabled={disabled}
          placeholder="4"
        />
        <Select
          label="Event type"
          value={form.eventType}
          onChange={setField('eventType')}
          error={errors.eventType}
          options={EVENT_TYPE_OPTIONS}
          hint={datesDerived ? 'Fixed while the trip has departures.' : undefined}
          disabled={disabled || datesDerived}
        />
      </div>

      <Field
        label="Venue name"
        value={form.venueName}
        onChange={setField('venueName')}
        error={errors.venueName}
        hint="Optional."
        disabled={disabled}
        placeholder="Jawaharlal Nehru Stadium"
        autoComplete="off"
      />

      <Field
        label="Venue address"
        value={form.venueAddress}
        onChange={setField('venueAddress')}
        error={errors.venueAddress}
        hint="Optional."
        disabled={disabled}
        placeholder="Lodhi Road, New Delhi"
        autoComplete="off"
      />

      <Textarea
        label="Description"
        value={form.description}
        onChange={setField('description')}
        error={errors.description}
        hint="Optional. Shown to attendees."
        disabled={disabled}
        placeholder="An unforgettable evening…"
      />

      <Field
        label="Show “Who’s Going” after N attendees"
        type="number"
        min="0"
        value={form.whosGoingMin}
        onChange={setField('whosGoingMin')}
        error={errors.whosGoingMin}
        hint="Hide the Who’s Going section on the event page until this many people have bought a ticket — so early visitors never see an empty list. 0 = always show."
        disabled={disabled}
        placeholder="0"
      />

      <Field
        label="Platform fee (₹ per person)"
        type="number"
        min="0"
        step="0.01"
        value={form.platformFeeRupees}
        onChange={setField('platformFeeRupees')}
        error={errors.platformFeeRupees}
        hint="Added to each booking after any discount and before GST — charged per person the ticket admits (a Couple Pass pays it twice). 0 = no fee."
        disabled={disabled}
        placeholder="0"
      />

      {/* Cashback on tickets (WALLETSHOPS.md decision 17, 26 Dec 2026): what a
          buyer earns back into their Cirkle wallet on this event's tickets, on
          the part they pay with money, the moment the payment succeeds. Left
          at "No cashback", the event gives none. */}
      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label="Cashback on tickets"
          value={form.cashbackType}
          onChange={setField('cashbackType')}
          options={CASHBACK_TYPE_OPTIONS}
          placeholder="No cashback"
          disabled={disabled}
          hint="What a buyer earns back into their Cirkle wallet. Lands when the payment succeeds; only the part paid with money earns."
        />
        {form.cashbackType && (
          <Field
            label={cashbackAmountLabel(form.cashbackType)}
            inputMode="decimal"
            value={form.cashbackAmount}
            onChange={setField('cashbackAmount')}
            error={errors.cashbackAmount}
            disabled={disabled}
            placeholder={form.cashbackType === 'percent' ? '10' : '50'}
          />
        )}
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-gray-700">
          Required social handles
        </legend>
        <p className="mt-1 text-xs text-gray-500">
          Attendees must have these handles on their profile before they can buy
          a ticket (open events) or request an invitation (invite-only).
        </p>
        <div className="mt-3 space-y-2.5">
          {SOCIAL_REQUIREMENTS.map(({ key, label }) => (
            <Checkbox
              key={key}
              label={label}
              checked={form[key]}
              onChange={setChecked(key)}
              disabled={disabled}
            />
          ))}
        </div>

        {/* Applies to both event types, at different moments: it gates the
            invitation request on invite-only events and the purchase on open
            ones. The hint names the moment for the type currently chosen. */}
        <div className="mt-4">
          <Field
            label="Google Form for extra questions"
            value={form.googleFormUrl}
            onChange={setField('googleFormUrl')}
            error={errors.googleFormUrl}
            hint={
              form.eventType === 'invite_only'
                ? 'Optional. Applicants must fill this form before requesting an invitation; the organizer reviews responses in Google Forms before accepting.'
                : 'Optional. Attendees must confirm they have filled this form before buying a ticket; the organizer sees responses in Google Forms.'
            }
            disabled={disabled}
            placeholder="https://forms.gle/…"
            autoComplete="off"
          />
        </div>

        {/* The event's WhatsApp group (24 Dec 2026): shown near the top of the
            consumer event page as a "Join WhatsApp group" call to action. Left
            empty, the event page shows no button at all (founder's rule).
            Only a group invite link is accepted; the backend enforces it too. */}
        <div className="mt-4">
          <Field
            label="WhatsApp group link"
            value={form.whatsappGroupUrl}
            onChange={setField('whatsappGroupUrl')}
            error={errors.whatsappGroupUrl}
            hint="Optional. Filled, the event page shows a Join WhatsApp group button; empty, no button. In WhatsApp: group info → Invite via link → Copy link. Logged-in users see the link; visitors are asked to log in first."
            disabled={disabled}
            placeholder="https://chat.whatsapp.com/…"
            autoComplete="off"
          />
        </div>
      </fieldset>
    </div>
  )
}
