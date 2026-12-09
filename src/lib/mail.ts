import nodemailer, { type Transporter } from 'nodemailer';
import { APP_NAME } from './brand';

// Gmail SMTP with an App Password (myaccount.google.com/apppasswords).
// Gmail allows roughly 500 emails a day; move to Resend/Brevo when you outgrow that.

let transporter: Transporter | null = null;

export function mailEnabled() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS?.replace(/\s+/g, '') },
    });
  }
  return transporter;
}

/** Checks the Gmail login without sending anything. */
export async function verifyMail() {
  if (!mailEnabled()) throw new Error('SMTP_USER / SMTP_PASS are not set');
  await getTransporter().verify();
}

export async function sendMail(to: string | string[], subject: string, html: string, text: string) {
  if (!mailEnabled()) return;
  const list = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!list.length) return;
  await getTransporter().sendMail({
    from: { name: process.env.MAIL_FROM_NAME || APP_NAME, address: process.env.SMTP_USER! },
    // one person: normal "To"; several: BCC so they don't see each other's addresses
    ...(list.length === 1 ? { to: list[0] } : { bcc: list }),
    subject,
    text,
    html,
  });
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Simple branded email: a headline, a message, and one button. */
export function noddEmail({ title, body, cta, url }: { title: string; body: string; cta: string; url: string }) {
  const html = `<!doctype html><html><body style="margin:0;background:#f4f1ea;font-family:Arial,Helvetica,sans-serif;color:#14130f">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" style="max-width:520px;background:#fffdf8;border:1px solid #e4dfd2;border-radius:20px" cellpadding="0" cellspacing="0">
      <tr><td style="padding:28px 28px 8px"><span style="font-size:22px;font-weight:800">social<span style="color:#7c5cff">share</span><span style="color:#ff6b4a">.</span></span></td></tr>
      <tr><td style="padding:8px 28px 0"><h1 style="margin:0;font-size:20px;line-height:1.3">${esc(title)}</h1></td></tr>
      <tr><td style="padding:12px 28px 0;font-size:15px;line-height:1.5;color:#3b3930">${esc(body)}</td></tr>
      <tr><td style="padding:24px 28px 28px"><a href="${esc(url)}" style="display:inline-block;background:#14130f;color:#d4ff3a;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">${esc(cta)}</a></td></tr>
    </table>
    <p style="font-size:12px;color:#7a7565;margin-top:16px">You get this because you're on a ${APP_NAME} team.</p>
  </td></tr></table></body></html>`;
  const text = `${title}\n\n${body}\n\n${cta}: ${url}`;
  return { html, text };
}
