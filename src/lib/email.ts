import { Resend } from 'resend';
import { formatCurrency } from './utils';

let resendClient: Resend | null = null;

const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
};

const getFromAddress = () =>
  process.env.RESEND_FROM_EMAIL ??
  process.env.EMAIL_FROM ??
  process.env.RESTAURANT_NOTIFICATION_EMAIL ??
  null;

type OrderEmailLine = {
  name: string;
  quantity: number;
  totalCents: number;
  modifiers: string[];
};

type OrderEmailPayload = {
  customerName: string;
  customerEmail: string;
  pickupNote?: string | null;
  eventTitle: string;
  eventPickupWindow: string;
  pickupLocation?: string | null;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  pickupCode: string;
  lines: OrderEmailLine[];
};

const renderHtml = (payload: OrderEmailPayload) => {
  const linesHtml = payload.lines
    .map(
      (line) => `
        <tr>
          <td style="padding:8px 0;">
            <strong>${line.quantity}× ${line.name}</strong><br/>
            ${
              line.modifiers.length
                ? `<span style="color:#475569;font-size:14px;">${line.modifiers.join(', ')}</span>`
                : ''
            }
          </td>
          <td style="text-align:right;padding:8px 0;">${formatCurrency(line.totalCents)}</td>
        </tr>
      `,
    )
    .join('');

  return `
    <div style="font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:24px;background:#f8fafc;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;border:1px solid #e2e8f0;">
        <p style="font-size:14px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:.08em;">Gather Kitchen</p>
        <h1 style="font-size:22px;margin:8px 0 4px;color:#0f172a;">Order confirmed</h1>
        <p style="margin:0;color:#0f172a;font-size:16px;font-weight:700;letter-spacing:.08em;">Pickup code: <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#0f172a;color:#ffffff;">${payload.pickupCode}</span></p>
        <p style="margin:12px 0;color:#475569;font-size:15px;">Pickup during <strong>${payload.eventPickupWindow}</strong></p>
        ${
          payload.pickupLocation
            ? `<p style="margin:0 0 20px;color:#475569;font-size:15px;">Pickup location: <strong>${payload.pickupLocation}</strong></p>`
            : ''
        }
        <table style="width:100%;border-collapse:collapse;">
          <tbody>
            ${linesHtml}
          </tbody>
        </table>
        <hr style="margin:24px 0;border:0;border-top:1px solid #e2e8f0;" />
        <table style="width:100%;font-size:15px;">
          <tr>
            <td style="color:#475569;">Subtotal</td>
            <td style="text-align:right;font-weight:600;">${formatCurrency(payload.subtotalCents)}</td>
          </tr>
          <tr>
            <td style="color:#475569;">Tax</td>
            <td style="text-align:right;font-weight:600;">${formatCurrency(payload.taxCents)}</td>
          </tr>
          <tr>
            <td style="color:#0f172a;font-weight:700;">Total due at pickup</td>
            <td style="text-align:right;font-weight:700;">${formatCurrency(payload.totalCents)}</td>
          </tr>
        </table>
        ${
          payload.pickupNote
            ? `<div style="margin-top:16px;padding:12px;border-radius:8px;background:#f1f5f9;"><strong>Pickup note:</strong><br/>${payload.pickupNote}</div>`
            : ''
        }
        <p style="margin-top:24px;color:#94a3b8;font-size:13px;">Need to adjust your order? Reply to this email at least 2 hours before pickup.</p>
      </div>
    </div>
  `;
};

export const sendOrderConfirmationEmail = async (
  payload: OrderEmailPayload,
) => {
  const resend = getResendClient();
  const from = getFromAddress();
  const restaurantRecipient =
    process.env.RESTAURANT_NOTIFICATION_EMAIL ?? from ?? null;

  if (!resend || !from) {
    console.log('[email] confirmation (stub)', {
      to: payload.customerEmail,
      subject: `Order confirmed for ${payload.eventTitle}`,
      pickupCode: payload.pickupCode,
      pickupLocation: payload.pickupLocation,
    });
    if (restaurantRecipient) {
      console.log('[email] restaurant summary (stub)', {
        to: restaurantRecipient,
        subject: `New order from ${payload.customerName}`,
      });
    }
    return;
  }

  try {
    await resend.emails.send({
      from,
      to: payload.customerEmail,
      subject: `Order confirmed for ${payload.eventTitle}`,
      html: renderHtml(payload),
    });
  } catch (error) {
    console.error('[email] failed to send confirmation', error);
  }

  if (restaurantRecipient) {
    const plainSummary = payload.lines
      .map(
        (line) =>
          `${line.quantity} x ${line.name}${line.modifiers.length ? ` (${line.modifiers.join(', ')})` : ''}`,
      )
      .join('\n');

    try {
      await resend.emails.send({
        from,
        to: restaurantRecipient,
        subject: `New order from ${payload.customerName}`,
        text: [
        `Pickup code: ${payload.pickupCode}`,
        payload.pickupLocation ? `Pickup location: ${payload.pickupLocation}` : null,
        `Order total: ${formatCurrency(payload.totalCents)}`,
          `Customer: ${payload.customerName} (${payload.customerEmail})`,
          payload.pickupNote ? `Note: ${payload.pickupNote}` : null,
          '',
          plainSummary,
        ]
          .filter(Boolean)
          .join('\n'),
      });
    } catch (error) {
      console.error('[email] failed to send restaurant summary', error);
    }
  }
};
