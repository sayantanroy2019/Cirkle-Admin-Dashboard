import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getVenue, updateVenue, fieldErrors } from '../../api/plans'
import useAsync from '../../hooks/useAsync'
import { useIsAdministrative } from '../../store/authStore'
import { errorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import Button from '../../components/Button'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Spinner from '../../components/Spinner'
import VenueForm, { venueToForm, validateVenueForm } from '../../components/plans/VenueForm'
import { serverFieldErrors } from './PartnerVenueCreatePage'

/**
 * One partner venue: edit its details and ladder, or deactivate it. Venues
 * are never deleted — plans point at them — so "remove" is the Active
 * checkbox. BD admins see the form read-only.
 */
export default function PartnerVenueEditPage() {
  const { id } = useParams()
  const canEdit = useIsAdministrative()
  const fetcher = useCallback(() => getVenue(id), [id])
  const { data: venue, loading, error, reload } = useAsync(fetcher)
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (venue) setForm(venueToForm(venue)) }, [venue])

  const onChange = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
    setNotice(null)
  }

  const save = async (e) => {
    e.preventDefault()
    if (saving) return
    const { errs, payload } = validateVenueForm(form)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true); setNotice(null)
    try {
      await updateVenue(id, payload)
      setNotice({ tone: 'success', text: payload.isActive ? 'Venue saved.' : 'Venue saved and hidden from the posting form.' })
      await reload()
    } catch (err) {
      const fields = fieldErrors(err)
      if (Object.keys(fields).length) setErrors(serverFieldErrors(fields))
      else setNotice({ tone: 'error', text: errorMessage(err, "Couldn't save the venue.") })
    } finally { setSaving(false) }
  }

  if (loading && !form) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading venue…</p>
  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load this venue.")}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={reload}>Try again</Button>
          <Button variant="secondary" to="/venues">Back to venues</Button>
        </div>
      </div>
    )
  }
  if (!form) return null

  return (
    <>
      <PageHeader title={venue.name} description={`${venue.area} · ${venue.city.name}`}>
        <div className="flex items-center gap-2">
          <Badge tone={venue.isActive ? 'green' : 'gray'} dot>{venue.isActive ? 'Active' : 'Inactive'}</Badge>
          <Button variant="secondary" to={`/venues/${id}/dashboard`}>Venue dashboard</Button>
        </div>
      </PageHeader>
      <Link to="/venues" className="text-sm text-gray-500 hover:text-gray-900">← Partner venues</Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-gray-500">
        <span>{venue.planCount ?? 0} live {venue.planCount === 1 ? 'plan' : 'plans'} here</span>
        {venue.planCount > 0 && <Link to={`/plans?venueId=${venue.id}`} className="text-brand hover:underline">See them</Link>}
        <span>Added {formatDateTime(venue.createdAt)}</span>
      </div>

      {notice && <Alert tone={notice.tone} className="mt-4" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}
      {!canEdit && <Alert tone="warning" className="mt-4">Only administrative admins can change a venue.</Alert>}

      <form onSubmit={save} className="mt-4 max-w-3xl space-y-5" noValidate>
        <div className="rounded-xl border border-gray-200 p-5">
          <VenueForm form={form} errors={errors} onChange={onChange} disabled={!canEdit || saving} showActive />
        </div>
        {canEdit && (
          <div className="flex items-center gap-3">
            <Button type="submit" loading={saving}>{saving ? 'Saving…' : 'Save venue'}</Button>
            <span className="text-xs text-gray-500">Last changed {formatDateTime(venue.updatedAt)}. Ladder changes apply to plans posted from now on.</span>
          </div>
        )}
      </form>
    </>
  )
}
