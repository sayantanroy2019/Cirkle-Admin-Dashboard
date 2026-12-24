import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getEvent, updateEvent } from '../api/events'
import { listArtists } from '../api/artists'
import useEventOptions from '../hooks/useEventOptions'
import { errorMessage } from '../lib/errors'
import { EVENT_TYPE_LABELS, formatDateTime, isPast } from '../lib/format'
import { changedEventFields, eventToForm, validateEventForm } from '../lib/eventForm'
import { isCancelled } from '../lib/eventDeletion'
import { DEPARTURE_CATEGORY, departuresAllowedFor, describeDepartures, hasDepartures } from '../lib/departures'
import PageHeader from '../components/PageHeader'
import Button from '../components/Button'
import Alert from '../components/Alert'
import EventFields from '../components/EventFields'
import BannerUploader from '../components/BannerUploader'
import ItineraryUploader from '../components/ItineraryUploader'
import GalleryManager from '../components/GalleryManager'
import LineupManager from '../components/LineupManager'
import TicketCategories from '../components/TicketCategories'
import DeparturesCard from '../components/DeparturesCard'
import CouponManager from '../components/CouponManager'
import PromoPopupCard from '../components/PromoPopupCard'
import DeleteEventCard from '../components/DeleteEventCard'
import DeleteEventDialog from '../components/DeleteEventDialog'
import Spinner from '../components/Spinner'

function Card({ title, description, children }) {
  return (
    <section className="rounded-xl border border-gray-200 p-5">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export default function EventDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const options = useEventOptions()

  const [event, setEvent] = useState(null)
  const [form, setForm] = useState(null)
  // The lineup lives on its own endpoint, not on the event payload.
  const [artists, setArtists] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [flash, setFlash] = useState(location.state?.flash ?? '')
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  useEffect(() => {
    if (location.state?.flash) {
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [location.state, location.pathname, navigate])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [data, lineup] = await Promise.all([getEvent(id), listArtists(id)])
      setEvent(data)
      setForm(eventToForm(data))
      setArtists(lineup)
    } catch (err) {
      setLoadError(errorMessage(err, "Couldn't load this event."))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  /**
   * PATCH returns the base projection — it has `bannerUrl` but NOT `gallery`
   * or `organizer`. Merging keeps both on screen; replacing would wipe them.
   */
  const applyUpdate = (updated) => setEvent((prev) => ({ ...prev, ...updated }))

  /**
   * Departures change the event's own start and end on the server, so after
   * any departure change the event is re-read quietly — no spinner, no form
   * reset beyond the dates themselves.
   */
  const refreshAfterDepartures = async () => {
    try {
      const data = await getEvent(id)
      setEvent(data)
      setForm((f) => ({ ...f, startsAt: eventToForm(data).startsAt, endsAt: eventToForm(data).endsAt }))
    } catch (err) {
      setSaveError(errorMessage(err, "Saved, but couldn't reload the event. Refresh the page."))
    }
  }

  const setField = (key) => (e) => {
    const { value } = e.target
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((errs) => ({ ...errs, [key]: '' }))
    setFlash('')
  }

  /** Checkboxes carry their state on `checked`, not `value`. */
  const setChecked = (key) => (e) => {
    const { checked } = e.target
    setForm((f) => ({ ...f, [key]: checked }))
    setFlash('')
  }

  const handleSave = async (submitEvent) => {
    submitEvent.preventDefault()
    if (saving) return

    const payload = changedEventFields(form, event, { datesDerived: hasDepartures(event) })
    const startsAtChanged = 'startsAt' in payload

    // The backend only enforces the future-date rule when startsAt is in the
    // body, so a past event stays editable as long as the date isn't touched.
    const errs = validateEventForm(form, {
      requireAll: false,
      enforceFutureStart: startsAtChanged,
    })
    setErrors(errs)
    setSaveError('')
    if (Object.keys(errs).length > 0) return

    // An empty PATCH body is a 400 — short-circuit instead of surfacing it.
    if (Object.keys(payload).length === 0) {
      setFlash('No changes to save.')
      return
    }

    setSaving(true)
    try {
      const updated = await updateEvent(id, payload)
      applyUpdate(updated)
      setForm(eventToForm({ ...event, ...updated }))
      setFlash('Event updated.')
    } catch (err) {
      setSaveError(errorMessage(err, "Couldn't save those changes."))
    } finally {
      setSaving(false)
    }
  }

  if (loading || options.loading) {
    return (
      <p className="flex items-center gap-2 py-16 text-sm text-gray-500">
        <Spinner />
        Loading event…
      </p>
    )
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{loadError}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
          <Button variant="secondary" to="/events">
            Back to events
          </Button>
        </div>
      </div>
    )
  }

  const withDepartures = hasDepartures(event)
  // A trip with several dates is "past" once its LAST departure has returned.
  const past = withDepartures ? isPast(event.endsAt) : isPast(event.startsAt)
  // Cancelled = read-only. The backend refuses every mutation with 409
  // anyway; disabling the controls here just stops the admin finding that
  // out one button at a time.
  const cancelled = isCancelled(event)

  return (
    <>
      <PageHeader title={event.name}>
        <Button variant="secondary" to="/events">
          Back to events
        </Button>
      </PageHeader>

      <Link to="/events" className="text-sm text-gray-500 hover:text-gray-900">
        ← Events
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-500">
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            cancelled
              ? 'bg-red-50 text-red-700'
              : past
                ? 'bg-gray-100 text-gray-600'
                : 'bg-green-50 text-green-700'
          }`}
        >
          {cancelled ? 'Cancelled' : past ? 'Past' : 'Upcoming'}
        </span>
        <span>{withDepartures ? describeDepartures(event.departures) : formatDateTime(event.startsAt)}</span>
        <span>{EVENT_TYPE_LABELS[event.eventType] ?? event.eventType}</span>
        <span>
          {event.organizer ? (
            <>
              Assigned to{' '}
              <Link
                to={`/organizers/${event.organizer.id}`}
                className="font-medium text-brand hover:text-brand-dark"
              >
                {event.organizer.displayName}
              </Link>
            </>
          ) : (
            <span className="text-gray-400">Unassigned</span>
          )}
        </span>
      </div>

      {flash && (
        <Alert className="mt-4" tone="success" onDismiss={() => setFlash('')}>
          {flash}
        </Alert>
      )}

      {cancelled && (
        <Alert className="mt-4" tone="error">
          <p className="font-medium">
            Cancelled on {formatDateTime(event.cancelledAt)}
            {event.cancelledBy ? ` by ${event.cancelledBy.displayName}` : ''}.
          </p>
          {event.cancelReason && <p className="mt-1">Reason: {event.cancelReason}</p>}
          <p className="mt-1">
            Attendees no longer see this event and nothing here can be changed. Its orders and
            tickets are still in Oversight.
          </p>
        </Alert>
      )}

      {/* A disabled fieldset switches off every control inside it at once —
          inputs, file pickers, save buttons — without threading a prop through
          seven managers. Links keep working. */}
      <fieldset disabled={cancelled} className="mt-6 min-w-0 space-y-5">
        <div className="max-w-2xl">
          <Card title="Details">
            <form onSubmit={handleSave} className="space-y-5" noValidate>
              {saveError && <Alert tone="error">{saveError}</Alert>}

              <EventFields
                form={form}
                setField={setField}
                setChecked={setChecked}
                errors={errors}
                options={options}
                disabled={saving}
                datesDerived={withDepartures}
              />

              {!cancelled && (
                <Button type="submit" loading={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </Button>
              )}
            </form>
          </Card>
        </div>

        {event.categoryId === DEPARTURE_CATEGORY && (
          <Card
            title="Departures"
            description="A trip that leaves on several dates. Set the time of day and how long it lasts once, then pick the dates on the calendar. Buyers choose a date before they choose a ticket; one person can hold one ticket per date."
          >
            {departuresAllowedFor(event) ? (
              <DeparturesCard
                eventId={id}
                saved={{
                  departureTime: event.departureTime,
                  departureDurationMinutes: event.departureDurationMinutes,
                  departures: event.departures ?? [],
                }}
                categories={event.categories ?? []}
                onChange={refreshAfterDepartures}
              />
            ) : (
              <p className="rounded-lg border border-dashed border-gray-300 bg-gray-50/50 px-4 py-6 text-center text-sm text-gray-500">
                Departures are for open-to-all trips only. Change the event type to Open above to give this
                trip more than one date.
              </p>
            )}
          </Card>
        )}

        <Card
          title="Itinerary"
          description="Optional PDF supplied by the organizer. When present, attendees see an Itinerary section on the event page; removing it hides that section entirely."
        >
          <ItineraryUploader
            eventId={id}
            itineraryUrl={event.itineraryUrl}
            onChange={(itineraryUrl) => {
              setEvent((prev) => ({ ...prev, itineraryUrl }))
              setFlash(itineraryUrl ? 'Itinerary updated.' : 'Itinerary removed.')
            }}
          />
        </Card>

        <Card
          title="Banner"
          description="The main image for this event. Replacing it takes effect immediately."
        >
          <BannerUploader
            eventId={id}
            bannerUrl={event.bannerUrl}
            onChange={(bannerUrl) => {
              setEvent((prev) => ({ ...prev, bannerUrl }))
              setFlash('Banner updated.')
            }}
          />
        </Card>

        <Card
          title="Ticket categories"
          description="What a ticket costs here, how many people one admits, and how many exist. Total capacity is derived — there's nothing to type for it."
        >
          <TicketCategories
            eventId={id}
            categories={event.categories}
            capacitySummary={event.capacitySummary}
            onChange={applyUpdate}
          />
        </Card>

        <Card
          title="Coupon codes"
          description="Percentage discounts for this event only, usable inside their validity window. GST is charged on the discounted price. Deactivate is the kill switch for a leaked code."
        >
          <CouponManager eventId={id} />
        </Card>

        <Card
          title="Promo popup"
          description="A flash-sale popup users see when they land on this event's page — once per session, while Active and inside its window. Attach a coupon to show its live code."
        >
          <PromoPopupCard eventId={id} />
        </Card>

        <Card
          title="Lineup"
          description="Up to 10 artists, in order — the first is the headliner. Names, handles and order save together; photos save as soon as you pick them."
        >
          <LineupManager eventId={id} artists={artists} onChange={setArtists} />
        </Card>

        <Card
          title="Gallery"
          description="Up to 5 additional images, in order. Saving replaces the whole gallery — it's all-or-nothing, so if one image fails nothing changes."
        >
          <GalleryManager
            eventId={id}
            gallery={event.gallery}
            onChange={(gallery) => setEvent((prev) => ({ ...prev, gallery }))}
          />
        </Card>
      </fieldset>

      {!cancelled && (
        <div className="mt-5">
          <DeleteEventCard onOpen={() => setConfirmingDelete(true)} />
        </div>
      )}

      {confirmingDelete && (
        <DeleteEventDialog
          event={event}
          onClose={() => setConfirmingDelete(false)}
          onDeleted={() => navigate('/events', { state: { flash: `“${event.name}” was deleted.` } })}
          onCancelled={(updated) => {
            // The DELETE response is the full detail projection — same as
            // GET — so replacing is safe here. (PATCH's is not; see applyUpdate.)
            setConfirmingDelete(false)
            setEvent(updated)
            setForm(eventToForm(updated))
            setFlash('Event cancelled. Attendees no longer see it; its orders and tickets are kept.')
          }}
          onAlreadyCancelled={() => {
            // Someone else got there first — show them the cancelled page.
            setConfirmingDelete(false)
            load()
          }}
        />
      )}
    </>
  )
}
