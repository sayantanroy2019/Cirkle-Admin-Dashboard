import { listCities } from '../../api/reference'
import useAsync from '../../hooks/useAsync'
import { emptyTierRow, tiersToRows, validateTierRows, maxDiscountPct } from '../../lib/discountTiers'
import { CASHBACK_TYPE_OPTIONS, cashbackRuleToForm, validateCashbackForm, cashbackAmountLabel } from '../../lib/cashbackRule'
import Field from '../../components/Field'
import Select from '../../components/Select'
import Checkbox from '../../components/Checkbox'
import Button from '../../components/Button'

/**
 * The partner venue form (PLANS.md §10.2): the fields a venue needs before
 * users can post plans there, the group-discount ladder Cirkle agreed with it
 * (§7.7), and the cashback a member earns by paying a plan's bill there
 * (WALLETSHOPS.md decision 16). Shared by the create and edit pages.
 */

export const venueToForm = (v) => ({
  name: v?.name ?? '',
  area: v?.area ?? '',
  cityId: v?.city?.id ?? '',
  mapUrl: v?.mapUrl ?? '',
  loginPhone: v?.loginPhone ?? '',
  tiers: tiersToRows(v?.discountTiers),
  isActive: v?.isActive ?? true,
  ...cashbackRuleToForm(v?.cashback),
})

/** → { errs, payload }. errs.tiers is keyed by row index (or 'all'). */
export const validateVenueForm = (form) => {
  const errs = {}
  if (!form.name.trim()) errs.name = 'Enter the venue name.'
  else if (form.name.trim().length > 80) errs.name = 'At most 80 characters.'
  if (!form.area.trim()) errs.area = 'Enter the area, e.g. Indiranagar.'
  else if (form.area.trim().length > 80) errs.area = 'At most 80 characters.'
  if (!form.cityId) errs.cityId = 'Pick a city.'
  const mapUrl = form.mapUrl.trim()
  if (mapUrl && !/^https?:\/\//i.test(mapUrl)) errs.mapUrl = 'Paste a full link starting with https://'
  const loginPhone = form.loginPhone.trim()
  if (loginPhone && !/^\+\d[\d\s-]{6,}$/.test(loginPhone)) errs.loginPhone = 'Include the country code, e.g. +91 98765 43210.'
  const ladder = validateTierRows(form.tiers)
  if (ladder.errors) errs.tiers = ladder.errors
  const cashback = validateCashbackForm(form)
  if (cashback.error) errs.cashbackAmount = cashback.error
  return {
    errs,
    payload: {
      name: form.name.trim(),
      area: form.area.trim(),
      cityId: form.cityId,
      mapUrl: mapUrl || null,
      loginPhone: loginPhone || null,
      discountTiers: ladder.tiers ?? [],
      isActive: !!form.isActive,
      cashback: cashback.payload ?? null,
    },
  }
}

export default function VenueForm({ form, errors, onChange, disabled, showActive = false }) {
  const { data: cities } = useAsync(listCities, [])
  const tierErrors = errors.tiers ?? {}
  const preview = validateTierRows(form.tiers)

  const setTier = (i, key, value) => {
    const tiers = form.tiers.map((t, idx) => (idx === i ? { ...t, [key]: value } : t))
    onChange('tiers', tiers)
  }
  const addTier = () => onChange('tiers', [...form.tiers, emptyTierRow()])
  const removeTier = (i) => onChange('tiers', form.tiers.length === 1 ? [emptyTierRow()] : form.tiers.filter((_, idx) => idx !== i))

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Venue name" value={form.name} onChange={(e) => onChange('name', e.target.value)} error={errors.name} disabled={disabled} placeholder="Third Wave Coffee" />
        <Field label="Area" value={form.area} onChange={(e) => onChange('area', e.target.value)} error={errors.area} disabled={disabled} placeholder="Indiranagar" hint="Shown under the name on the venue tile." />
        <Select label="City" value={form.cityId} onChange={(e) => onChange('cityId', e.target.value)} options={cities ?? []} placeholder="Choose a city" error={errors.cityId} disabled={disabled}
          hint="Users in this city see the venue first when they post." />
        <Field label="Map link" value={form.mapUrl} onChange={(e) => onChange('mapUrl', e.target.value)} error={errors.mapUrl} disabled={disabled} placeholder="https://maps.app.goo.gl/…" hint="Optional. Opens from the plan page." />
        <Field label="Venue login phone" value={form.loginPhone} onChange={(e) => onChange('loginPhone', e.target.value)} error={errors.loginPhone} disabled={disabled} placeholder="+91 98765 43210"
          hint="Optional for now. The venue dashboard will sign in with a code sent to this number." />
      </div>

      <section>
        <h3 className="text-sm font-semibold text-gray-900">Group discount ladder <span className="font-normal text-gray-500">(optional)</span></h3>
        <p className="mt-1 text-xs text-gray-500">
          The discount the venue gives a plan's group on their bill, by how many people come. A group gets the highest tier it reaches. Leave it empty if the venue gives no discount.
          {preview.tiers && preview.tiers.length > 0 && <> The venue tile will say <span className="font-medium text-gray-700">up to {maxDiscountPct(preview.tiers)}% off</span>.</>}
          {preview.tiers && preview.tiers.length === 0 && <> <span className="font-medium text-gray-700">No discount:</span> the app shows none for this venue.</>}
        </p>
        {tierErrors.all && <p className="mt-2 text-xs text-red-600">{tierErrors.all}</p>}
        <div className="mt-3 space-y-2">
          {form.tiers.map((t, i) => (
            <div key={i} className="flex flex-wrap items-start gap-2">
              <Field label={i === 0 ? 'People' : ''} aria-label="People" inputMode="numeric" value={t.people} onChange={(e) => setTier(i, 'people', e.target.value)} disabled={disabled} className="w-28" placeholder="2" />
              <span className={`text-sm text-gray-400 ${i === 0 ? 'mt-9' : 'mt-3'}`}>→</span>
              <Field label={i === 0 ? 'Discount %' : ''} aria-label="Discount percent" inputMode="numeric" value={t.pct} onChange={(e) => setTier(i, 'pct', e.target.value)} disabled={disabled} className="w-28" placeholder="10" />
              <button type="button" onClick={() => removeTier(i)} disabled={disabled} className={`rounded-lg px-2 py-2 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-800 disabled:opacity-50 ${i === 0 ? 'mt-7' : 'mt-1'}`} aria-label="Remove tier">
                Remove
              </button>
              {tierErrors[i] && <p className="basis-full text-xs text-red-600">{tierErrors[i]}</p>}
            </div>
          ))}
        </div>
        <Button type="button" variant="secondary" onClick={addTier} disabled={disabled || form.tiers.length >= 12} className="mt-3">Add tier</Button>
      </section>

      {/* WALLETSHOPS.md decision 16 (26 Dec 2026): what a member earns back by
          paying a plan's bill here through Cirkle. */}
      <section>
        <h3 className="text-sm font-semibold text-gray-900">Cashback <span className="font-normal text-gray-500">(optional)</span></h3>
        <p className="mt-1 text-xs text-gray-500">
          What a member earns back into their Cirkle wallet by paying a plan's bill here through the app — host or joiner, on the part they pay with money. It lands the moment the payment succeeds. Leave it at No cashback if this venue gives none.
        </p>
        <div className="mt-3 grid gap-5 sm:grid-cols-2">
          <Select
            label="Cashback"
            value={form.cashbackType}
            onChange={(e) => onChange('cashbackType', e.target.value)}
            options={CASHBACK_TYPE_OPTIONS}
            placeholder="No cashback"
            disabled={disabled}
          />
          {form.cashbackType && (
            <Field
              label={cashbackAmountLabel(form.cashbackType)}
              inputMode="decimal"
              value={form.cashbackAmount}
              onChange={(e) => onChange('cashbackAmount', e.target.value)}
              error={errors.cashbackAmount}
              disabled={disabled}
              placeholder={form.cashbackType === 'percent' ? '10' : '50'}
            />
          )}
        </div>
      </section>

      {showActive && (
        <Checkbox
          label="Active — users can post plans here"
          hint="Turn off to hide the venue from the posting form. Plans already posted here are unaffected."
          checked={form.isActive}
          onChange={(e) => onChange('isActive', e.target.checked)}
          disabled={disabled}
        />
      )}
    </div>
  )
}
