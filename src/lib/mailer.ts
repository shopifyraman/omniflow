import { mailEnabled, noddEmail, sendMail } from './mail';
import { APP_NAME } from './brand';

/** Sends a password reset link through the shared Gmail SMTP setup (SMTP_USER / SMTP_PASS). */
export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  if (!mailEnabled()) throw new Error('SMTP_USER and SMTP_PASS must be set in .env.local');
  const { html, text } = noddEmail({
    title: 'Reset your password',
    body: `We got a request to reset the password for ${to}. The button works for 15 minutes. If you didn’t ask for this, you can ignore this email — your password stays the same.`,
    cta: 'Set a new password',
    url: resetUrl,
  });
  await sendMail(to, `Reset your ${APP_NAME} password`, html, text);
}
