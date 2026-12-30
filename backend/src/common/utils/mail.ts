import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { usage } from './usage';
import { LOGO_CID, LOGO_PNG_BASE64 } from '../../modules/reminders/email-logo';

export type Mail = { subject: string; text: string; html: string };

/** True when the site has a mailbox to send from. */
export function mailConfigured(config: ConfigService) {
  return Boolean(config.get('SMTP_EMAIL') && config.get('SMTP_PASSWORD'));
}

/** One connection to the mailbox for every email, opened with the first one. */
let transport: Transporter | undefined;

/** Sends one email from the site's own address. */
export async function sendMail(config: ConfigService, to: string, mail: Mail) {
  const from = config.get<string>('SMTP_EMAIL');
  const pass = config.get<string>('SMTP_PASSWORD');
  if (!from || !pass)
    throw new ServiceUnavailableException('Email is not configured.');
  transport ??= nodemailer.createTransport({
    service: 'gmail',
    pool: true,
    maxConnections: 1,
    auth: { user: from, pass },
  });
  try {
    await transport.sendMail({
      from: `"Upsolve It" <${from}>`,
      to,
      ...mail,
      // The picture the template shows as the logo, inside the message.
      attachments: mail.html.includes(`cid:${LOGO_CID}`)
        ? [
            {
              filename: 'upsolve-it.png',
              content: Buffer.from(LOGO_PNG_BASE64, 'base64'),
              contentType: 'image/png',
              cid: LOGO_CID,
            },
          ]
        : [],
    });
    usage.mailSent++;
  } catch (err) {
    usage.mailFailed++;
    // The code only: the message can name the address it was going to.
    usage.lastMailFailure = {
      at: new Date(),
      message: (err as { code?: string }).code ?? 'SEND_FAILED',
    };
    throw err;
  }
}
