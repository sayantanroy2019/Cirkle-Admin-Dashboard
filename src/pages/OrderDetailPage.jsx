import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getOrder, returnOrderCashback } from '../api/oversight'
import useAsync from '../hooks/useAsync'
import { errorMessage } from '../lib/errors'
import { formatDateTime, formatPaise, fullName, shortId, titleCaseOrDash } from '../lib/format'
import PageHeader from '../components/PageHeader'
import Button from '../components/Button'
import DetailList from '../components/DetailList'
import Badge from '../components/Badge'
import { ORDER_STATUS_TONE } from '../lib/status'
import { Phone } from '../components/Contact'
import Spinner from '../components/Spinner'
import Alert from '../components/Alert'
import { useCanRefund } from '../store/authStore'
import { cashbackPartLabel, cashbackReturnedLabel, returnCashbackPrompt } from '../lib/cashbackReturn'

function Card({ title, children }) {
  return (
    <section className="rounded-xl border border-gray-200 p-5">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

export default function OrderDetailPage() {
  const { id } = useParams()
  const fetcher = useCallback(() => getOrder(id), [id])
  const { data: order, loading, error, reload } = useAsync(fetcher)
  // The cashback half of a refund (WALLETSHOPS.md §4A.3): refunds are by hand
  // today, so the admin refunds the money part in Razorpay and returns the
  // cashback part here. Audited on the backend; needs the refunds capability.
  const canRefund = useCanRefund()
  const [notice, setNotice] = useState(null)
  const [returning, setReturning] = useState(false)

  if (loading) {
    return (
      <p className="flex items-center gap-2 py-16 text-sm text-gray-500">
        <Spinner />
        Loading order…
      </p>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load this order.")}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
          <Button variant="secondary" to="/orders">
            Back to orders
          </Button>
        </div>
      </div>
    )
  }

  const b = order.breakdown ?? {}

  const returnCashback = async () => {
    const reason = window.prompt(returnCashbackPrompt(order.cashback.amountPaise))
    if (reason === null) return
    if (!reason.trim()) { setNotice({ tone: 'error', text: 'A reason is required.' }); return }
    setReturning(true); setNotice(null)
    try {
      const result = await returnOrderCashback(order.id, reason.trim())
      setNotice({ tone: 'success', text: `Returned ${formatPaise(result.returned.amountPaise)} of cashback to the buyer's wallet.` })
      await reload()
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err, "Couldn't return the cashback.") })
    } finally { setReturning(false) }
  }

  return (
    <>
      <PageHeader title={`Order ${shortId(order.id)}`}>
        <Button variant="secondary" to="/orders">
          Back to orders
        </Button>
      </PageHeader>

      <Link to="/orders" className="text-sm text-gray-500 hover:text-gray-900">
        ← Orders
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-500">
        <Badge tone={ORDER_STATUS_TONE[order.status] ?? 'gray'} dot>
          {titleCaseOrDash(order.status)}
        </Badge>
        <span>{formatDateTime(order.createdAt)}</span>
        <span className="font-mono text-xs" title={order.id}>
          {order.id}
        </span>
      </div>

      {notice && <Alert tone={notice.tone} className="mt-4 max-w-4xl" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}

      <div className="mt-6 grid max-w-4xl gap-5 md:grid-cols-2">
        <Card title="Price breakdown">
          <DetailList
            items={[
              { label: 'Base price', value: formatPaise(b.basePricePaise) },
              { label: 'Discount', value: b.discountPaise ? `− ${formatPaise(b.discountPaise)}` : formatPaise(0) },
              { label: 'Subtotal', value: formatPaise(b.subtotalPaise) },
              {
                label: `GST${b.gstPercentage != null ? ` (${b.gstPercentage}%)` : ''}`,
                value: formatPaise(b.gstPaise),
              },
              { label: b.cashbackPaise > 0 ? 'Total' : 'Total charged', value: formatPaise(b.totalPaise), strong: !(b.cashbackPaise > 0) },
              // Paid partly with Cirkle cashback (WALLETSHOPS.md §4A.3): the two halves.
              ...(b.cashbackPaise > 0
                ? [
                    { label: 'Paid with cashback', value: `− ${formatPaise(b.cashbackPaise)}` },
                    { label: 'Charged to card / UPI', value: formatPaise(b.moneyPaise), strong: true },
                  ]
                : []),
            ]}
          />
          <p className="mt-3 text-xs text-gray-500">
            Frozen at purchase — later edits to the event's price never change this.
          </p>
        </Card>

        <Card title={`Tickets${order.ticketCount ? ` · ${order.ticketCount}` : ''}`}>
          {order.items?.length ? (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-500">
                    <th className="pb-2 font-medium">Type</th>
                    <th className="pb-2 text-right font-medium">Qty</th>
                    <th className="pb-2 text-right font-medium">Unit</th>
                    <th className="pb-2 text-right font-medium">Line</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.eventTicketCategoryId} className="border-t border-gray-100">
                      <td className="py-1.5 text-gray-900">
                        {item.categoryName}
                        <span className="block text-xs text-gray-500">
                          admits {item.admitsCount} each
                        </span>
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{item.quantity}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatPaise(item.unitPricePaise)}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatPaise(item.linePaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-gray-500">
                One QR for the whole booking — admits {order.admitsTotal}{' '}
                {order.admitsTotal === 1 ? 'person' : 'people'}. Unit prices are frozen per line.
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-500">No line items recorded for this order.</p>
          )}
        </Card>

        <Card title="Payment">
          <DetailList
            items={[
              {
                label: 'Method',
                value: order.paymentMethod
                  ? `${titleCaseOrDash(order.paymentMethod)}${
                      order.paymentMethodDetail ? ` · ${order.paymentMethodDetail}` : ''
                    }`
                  : null,
              },
              {
                label: 'Cashback',
                value: order.cashback ? (
                  <span>
                    {cashbackPartLabel({ cashbackPaise: b.cashbackPaise, totalPaise: b.totalPaise })}
                    {cashbackReturnedLabel(order.cashback) ? (
                      <span className="block text-xs text-gray-500">{cashbackReturnedLabel(order.cashback)}</span>
                    ) : canRefund ? (
                      <span className="mt-1.5 block">
                        <Button variant="secondary" onClick={returnCashback} loading={returning}>Return cashback</Button>
                      </span>
                    ) : null}
                  </span>
                ) : null,
              },
              {
                label: 'Razorpay order',
                value: order.razorpayOrderId ? (
                  <span className="font-mono text-xs">{order.razorpayOrderId}</span>
                ) : null,
              },
              {
                label: 'Razorpay payment',
                value: order.razorpayPaymentId ? (
                  <span className="font-mono text-xs">{order.razorpayPaymentId}</span>
                ) : null,
              },
              {
                label: 'Coupon',
                value: order.coupon ? (
                  <span>
                    <span className="font-mono text-xs">{order.coupon.code}</span>
                    {order.coupon.discountFlatPaise != null &&
                      ` · ${formatPaise(order.coupon.discountFlatPaise)} off`}
                  </span>
                ) : null,
              },
            ]}
          />
        </Card>

        <Card title="Event">
          <DetailList
            items={[
              {
                label: 'Name',
                value: order.event ? (
                  <Link
                    to={`/events/${order.event.id}`}
                    className="font-medium text-brand hover:text-brand-dark"
                  >
                    {order.event.name}
                  </Link>
                ) : null,
              },
            ]}
          />
        </Card>

        <Card title="Buyer">
          <DetailList
            items={[
              {
                label: 'Name',
                value: order.user ? (
                  <Link
                    to={`/users/${order.user.id}`}
                    className="font-medium text-brand hover:text-brand-dark"
                  >
                    {fullName(order.user.firstName)}
                  </Link>
                ) : null,
              },
              { label: 'Phone', value: <Phone value={order.user?.phone} /> },
            ]}
          />
        </Card>

        <Card title="Ticket">
          {order.ticket ? (
            <DetailList
              items={[
                {
                  label: 'Booking ref',
                  value: (
                    <Link
                      to={`/tickets/${order.ticket.id}`}
                      className="font-mono text-xs font-medium text-brand hover:text-brand-dark"
                    >
                      {order.ticket.bookingRef}
                    </Link>
                  ),
                },
                {
                  label: 'Checked in',
                  value: (
                    <Badge tone={order.ticket.checkedIn ? 'green' : 'gray'} dot>
                      {order.ticket.checkedIn ? 'Checked in' : 'Not checked in'}
                    </Badge>
                  ),
                },
              ]}
            />
          ) : (
            <p className="text-sm text-gray-500">
              No ticket — one is issued only once an order is paid.
            </p>
          )}
        </Card>
      </div>
    </>
  )
}
