import 'server-only';
import nodemailer from 'nodemailer';

/**
 * 메일 발송 — SMTP_HOST가 있으면 SMTP로, 없으면(개발 중) 서버 콘솔에 내용을 출력.
 */
interface Mail {
  to: string;
  subject: string;
  text: string;
}

export async function sendMail({ to, subject, text }: Mail) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  if (!SMTP_HOST) {
    console.info(`\n[메일 — SMTP 미설정, 콘솔 출력]\n받는 사람: ${to}\n제목: ${subject}\n\n${text}\n`);
    return;
  }
  const port = Number(SMTP_PORT) || 587;
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  await transport.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text });
}
