import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createVenue, fieldErrors } from '../../api/plans'
import { errorMessage } from '../../lib/errors'
import PageHeader from '../../components/PageHeader'
import Button from '../../components/Button'
import Alert from '../../components/Alert'
import VenueForm, { venueToForm, validateVenueForm } from '../../components/plans/VenueForm'

export default function PartnerVenueCreatePage() {
  const navigate = useNavigate()
  const [form, setForm] = useState(venueToForm(null))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onChange = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    const { errs, payload } = validateVenueForm(form)
    setErrors(errs)
    setFormError('')
    if (Object.keys(errs).length) return
    setSubmitting(true)
    try {
      const created = await createVenue(payload)
      navigate(`/venues/${created.id}`, { replace: true })
    } catch (err) {
      const fields = fieldErrors(err)
      if (Object.keys(fields).length) setErrors(serverFieldErrors(fields))
      else setFormError(errorMessage(err, "Couldn't add the venue."))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader title="Add partner venue" description="It is active the moment it is saved: users in its city see it at the top of the venue list when they post." />
      <Link to="/venues" className="text-sm text-gray-500 hover:text-gray-900">← Partner venues</Link>

      <form onSubmit={handleSubmit} className="mt-4 max-w-3xl space-y-5" noValidate>
        {formError && <Alert tone="error" onDismiss={() => setFormError('')}>{formError}</Alert>}
        <div className="rounded-xl border border-gray-200 p-5">
          <VenueForm form={form} errors={errors} onChange={onChange} disabled={submitting} />
        </div>
        <div className="flex gap-3">
          <Button type="submit" loading={submitting}>{submitting ? 'Adding…' : 'Add venue'}</Button>
          <Button variant="secondary" to="/venues" disabled={submitting}>Cancel</Button>
        </div>
      </form>
    </>
  )
}

/** The backend's { field: message } → the form's error keys (its ladder error is ladder-wide). */
export const serverFieldErrors = (fields) => {
  const out = { ...fields }
  if (fields.discountTiers) { out.tiers = { all: fields.discountTiers }; delete out.discountTiers }
  return out
}
