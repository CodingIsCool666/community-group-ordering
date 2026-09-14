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
  totalCents: number;
  pickupCode: string;
  cancelToken: string;
  lines: OrderEmailLine[];
};

const resolveSiteBaseUrl = () => {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    let value = candidate.trim();
    if (!value) continue;
    if (!/^https?:\/\//i.test(value)) {
      value = `https://${value}`;
    }
    try {
      const url = new URL(value);
      return url.origin.replace(/\/+$/, '');
    } catch {
      continue;
    }
  }

  return 'http://localhost:3000';
};

const buildManageUrl = (token: string) => `${resolveSiteBaseUrl()}/cancel/${token}`;

const renderHtml = (
  payload: OrderEmailPayload & { manageUrl: string | null },
  updated: boolean,
) => {
  const preheader = updated
    ? 'Your updated order details and edit or cancel link are inside.'
    : 'Your order is confirmed. Pickup code, summary, and edit or cancel link inside.';

  const rows = payload.lines
    .map((line) => {
      const modifiers =
        line.modifiers.length > 0
          ? `<div style="margin-top:4px;color:#475569;font-size:13px;">${line.modifiers.join(', ')}</div>`
          : '';
      return `<tr><td style="padding:8px 0;"><strong style="display:block;margin-bottom:2px;">${line.quantity} x ${line.name}</strong>${modifiers}</td><td style="padding:8px 0;text-align:right;font-weight:600;">${formatCurrency(
        line.totalCents,
      )}</td></tr>`;
    })
    .join('');

  const pickupLocation = payload.pickupLocation
    ? `<p style="margin:0 0 16px;color:#475569;font-size:15px;">Pickup location: <strong>${payload.pickupLocation}</strong></p>`
    : '';
  const pickupNote = payload.pickupNote
    ? `<div style="margin-top:16px;padding:12px;border-radius:8px;background:#f1f5f9;"><strong>Pickup note:</strong><br/>${payload.pickupNote}</div>`
    : '';
  const manageLink = payload.manageUrl
    ? `<div style="margin-top:20px;padding:16px;border-radius:8px;background:#eff6ff;color:#1f2937;font-size:15px;"><p style="margin:0 0 8px;"><strong>Need to edit or cancel?</strong></p><p style="margin:0 0 12px;">需要修改或取消訂單？</p><a href="${payload.manageUrl}" style="display:inline-block;padding:10px 16px;border-radius:999px;background:#0f172a;color:#ffffff;font-weight:700;text-decoration:none;">Edit / Cancel order · 修改 / 取消訂單</a></div>`
    : '';

  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1" />',
    `<title>${updated ? 'Order updated' : 'Order confirmed'}</title></head>`,
    "<body style=\"margin:0;padding:0;background:#f8fafc;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;\">",
    `<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${preheader}</span>`,
    '<div style="padding:24px;">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;border:1px solid #e2e8f0;">',
    "<p style=\"margin:0 0 4px;font-size:14px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:.08em;\">Gather Kitchen</p>",
    `<h1 style="margin:0 0 16px;font-size:22px;color:#0f172a;">${updated ? 'Order updated · 訂單已更新' : 'Order confirmed · 訂單已確認'}</h1>`,
    `<p style="margin:0 0 12px;color:#0f172a;font-size:16px;font-weight:700;">Pickup code: <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#0f172a;color:#ffffff;">${payload.pickupCode}</span></p>`,
    `<p style="margin:0 0 12px;color:#475569;font-size:15px;">Pickup during <strong>${payload.eventPickupWindow}</strong></p>`,
    pickupLocation,
    `<table role="presentation" style="width:100%;border-collapse:collapse;">${rows}</table>`,
    '<hr style="margin:20px 0;border:0;border-top:1px solid #e2e8f0;" />',
    '<table role="presentation" style="width:100%;font-size:15px;border-collapse:collapse;">',
    `<tr><td style="color:#475569;">Subtotal</td><td style="text-align:right;font-weight:600;">${formatCurrency(payload.subtotalCents)}</td></tr>`,
    `<tr><td style="color:#0f172a;font-weight:700;">Total due at pickup</td><td style="text-align:right;font-weight:700;">${formatCurrency(payload.totalCents)}</td></tr>`,
    '</table>',
    pickupNote,
    manageLink,
    '</div></div></body></html>',
  ]
    .filter(Boolean)
    .join('');
};

const renderText = (
  payload: OrderEmailPayload,
  manageUrl: string | null,
  updated: boolean,
) => {
  const lines = payload.lines.map((line) => {
    const modifiers = line.modifiers.length ? ` (${line.modifiers.join(', ')})` : '';
    return `- ${line.quantity} x ${line.name}${modifiers} - ${formatCurrency(line.totalCents)}`;
  });

  return [
    `${updated ? 'Order updated' : 'Order confirmed'} for ${payload.eventTitle}`,
    `Pickup code: ${payload.pickupCode}`,
    `Pickup window: ${payload.eventPickupWindow}`,
    payload.pickupLocation ? `Pickup location: ${payload.pickupLocation}` : null,
    '',
    'Order summary:',
    ...lines,
    '',
    `Subtotal: ${formatCurrency(payload.subtotalCents)}`,
    `Total due at pickup: ${formatCurrency(payload.totalCents)}`,
    payload.pickupNote ? `Pickup note: ${payload.pickupNote}` : null,
    manageUrl ? `Edit or cancel order / 修改或取消訂單: ${manageUrl}` : null,
  ]
    .filter(Boolean)
    .join('\n');
};

const sendOrderReceiptEmail = async (
  payload: OrderEmailPayload,
  kind: 'confirmed' | 'updated',
) => {
  const resend = getResendClient();
  const from = getFromAddress();
  const restaurantRecipient =
    process.env.RESTAURANT_NOTIFICATION_EMAIL ?? from ?? null;
  const manageUrl = buildManageUrl(payload.cancelToken);
  const updated = kind === 'updated';
  const customerSubject = `${updated ? 'Order updated' : 'Order confirmed'} for ${payload.eventTitle}`;
  const restaurantSubject = `${updated ? 'Updated order' : 'New order'} from ${payload.customerName}`;

  if (!resend || !from) {
    console.log(`[email] ${kind} (stub)`, {
      to: payload.customerEmail,
      subject: customerSubject,
      pickupCode: payload.pickupCode,
      pickupLocation: payload.pickupLocation,
      manageUrl,
    });
    if (restaurantRecipient) {
      console.log('[email] restaurant summary (stub)', {
        to: restaurantRecipient,
        subject: restaurantSubject,
        manageUrl,
      });
    }
    return;
  }

  try {
    await resend.emails.send({
      from,
      to: payload.customerEmail,
      subject: customerSubject,
      html: renderHtml({ ...payload, manageUrl }, updated),
      text: renderText(payload, manageUrl, updated),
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
        subject: restaurantSubject,
        text: [
          `Pickup code: ${payload.pickupCode}`,
          payload.pickupLocation ? `Pickup location: ${payload.pickupLocation}` : null,
          `Order total: ${formatCurrency(payload.totalCents)}`,
          `Customer: ${payload.customerName} (${payload.customerEmail})`,
          payload.pickupNote ? `Note: ${payload.pickupNote}` : null,
          manageUrl ? `Customer edit / cancel link: ${manageUrl}` : null,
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

export const sendOrderConfirmationEmail = async (
  payload: OrderEmailPayload,
) => sendOrderReceiptEmail(payload, 'confirmed');

export const sendOrderUpdateEmail = async (payload: OrderEmailPayload) =>
  sendOrderReceiptEmail(payload, 'updated');

type OrderCancellationEmailPayload = {
  customerName: string;
  customerEmail: string;
  eventTitle: string;
  pickupWindow: string;
  pickupLocation?: string | null;
  totalCents: number;
  cancelledAt: string;
};

const renderCancelHtml = (
  payload: OrderCancellationEmailPayload & { homeUrl: string },
) => {
  const pickupLocation = payload.pickupLocation
    ? `<p style="margin:0 0 16px;color:#475569;font-size:15px;">Pickup location: <strong>${payload.pickupLocation}</strong></p>`
    : '';
  const total = formatCurrency(payload.totalCents);

  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1" />',
    '<title>Order cancelled</title></head>',
    "<body style=\"margin:0;padding:0;background:#f8fafc;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;\">",
    '<div style="padding:24px;">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;border:1px solid #e2e8f0;">',
    "<p style=\"margin:0 0 4px;font-size:14px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:.08em;\">Gather Kitchen</p>",
    '<h1 style="margin:0 0 16px;font-size:22px;color:#0f172a;">Order cancelled</h1>',
    `<p style="margin:0 0 12px;color:#0f172a;font-size:16px;">Hi ${payload.customerName ||
      'there'},</p>`,
    `<p style="margin:0 0 12px;color:#475569;font-size:15px;">Your order for <strong>${payload.eventTitle}</strong> has been cancelled successfully. You do not need to take any further action.</p>`,
    `<p style="margin:0 0 12px;color:#475569;font-size:15px;">Originally scheduled pickup window: <strong>${payload.pickupWindow}</strong></p>`,
    pickupLocation,
    `<p style="margin:0 0 16px;color:#475569;font-size:15px;">Total reserved at pickup: <strong>${total}</strong></p>`,
    `<p style="margin:0 0 0;color:#475569;font-size:15px;">If you change your mind, you can place a new order anytime at <a href="${payload.homeUrl}" style="color:#0f172a;font-weight:600;">${payload.homeUrl.replace(
      /^https?:\/\//,
      '',
    )}</a>.</p>`,
    '</div></div></body></html>',
  ].join('');
};

const renderCancelText = (
  payload: OrderCancellationEmailPayload & { homeUrl: string },
) => {
  const lines = [
    `Hi ${payload.customerName || 'there'},`,
    `Your order for ${payload.eventTitle} has been cancelled successfully.`,
    `Pickup window: ${payload.pickupWindow}`,
    payload.pickupLocation ? `Pickup location: ${payload.pickupLocation}` : null,
    `Total reserved at pickup: ${formatCurrency(payload.totalCents)}`,
    '',
    `You can place a new order anytime: ${payload.homeUrl}`,
  ].filter(Boolean);

  return lines.join('\n');
};

export const sendOrderCancellationEmail = async (
  payload: OrderCancellationEmailPayload,
) => {
  if (!payload.customerEmail) return;

  const resend = getResendClient();
  const from = getFromAddress();
  const homeUrl = resolveSiteBaseUrl();

  if (!resend || !from) {
    console.log('[email] cancellation (stub)', {
      to: payload.customerEmail,
      subject: `Order cancelled for ${payload.eventTitle}`,
      pickupWindow: payload.pickupWindow,
      pickupLocation: payload.pickupLocation,
    });
    return;
  }

  try {
    await resend.emails.send({
      from,
      to: payload.customerEmail,
      subject: `Order cancelled for ${payload.eventTitle}`,
      html: renderCancelHtml({ ...payload, homeUrl }),
      text: renderCancelText({ ...payload, homeUrl }),
    });
  } catch (error) {
    console.error('[email] failed to send cancellation', error);
  }
};
