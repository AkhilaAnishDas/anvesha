import crypto from 'crypto';
import nodemailer from 'nodemailer';
import mammoth from 'mammoth';
import { getConfiguredGeminiKey } from './env.ts';
import { readDb, writeDb } from './storage.ts';
import { extractTextFromDocumentViaGemini } from './ai.ts';

export function buildAnveshaEmailHtml(params: {
  recipientName: string;
  headline: string;
  bodyText: string;
  otpCode?: string;
  ctaUrl?: string;
  ctaLabel?: string;
}): string {
  const safeName = params.recipientName.replace(/[<>]/g, '');
  const safeBody = params.bodyText.replace(/[<>]/g, '');
  const otpBlock = params.otpCode
    ? `<div style="margin:24px 0;padding:18px;border:1px solid #C7A76C;background:#FAF8F2;border-radius:10px;text-align:center;">
         <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#687386;margin-bottom:6px;">One-Time Verification Code</div>
         <div style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:6px;color:#0C1930;">${params.otpCode}</div>
       </div>`
    : '';
  const ctaBlock =
    params.ctaUrl && params.ctaLabel
      ? `<div style="margin:24px 0;">
           <a href="${params.ctaUrl}" style="display:inline-block;padding:12px 24px;background:#0C1930;color:#FAF8F2;text-decoration:none;border-radius:8px;font-weight:600;">${params.ctaLabel}</a>
         </div>`
      : '';

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#FAF8F2;font-family:system-ui,-apple-system,sans-serif;color:#14243B;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E1D8;border-radius:12px;overflow:hidden;">
      <div style="background:#0C1930;padding:20px 28px;border-bottom:2px solid #C7A76C;">
        <span style="font-size:20px;font-weight:700;color:#FAF8F2;letter-spacing:1px;">ANVESHA</span>
        <span style="float:right;font-size:12px;color:#C7A76C;margin-top:4px;">Powered by ZIVA AI</span>
      </div>
      <div style="padding:28px;">
        <h2 style="margin:0 0 12px;color:#0C1930;font-size:20px;">${params.headline}</h2>
        <p style="margin:0 0 12px;line-height:1.6;">Namaste ${safeName},</p>
        <p style="margin:0 0 16px;line-height:1.6;color:#334155;">${safeBody}</p>
        ${otpBlock}
        ${ctaBlock}
        <hr style="border:none;border-top:1px solid #E5E1D8;margin:24px 0;" />
        <p style="margin:0;font-size:12px;color:#687386;">ANVESHA — Discover Skills. Unlock Opportunities. Shape Your Future.</p>
      </div>
    </div>
  </body>
</html>`;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  category: string;
  recipientName: string;
  headline: string;
  bodyText: string;
  otpCode?: string;
  ctaUrl?: string;
  ctaLabel?: string;
}): Promise<{ deliveryMode: 'live_resend' | 'live_smtp' | 'sandbox_preview'; id: string }> {
  const html = buildAnveshaEmailHtml(params);
  let deliveryMode: 'live_resend' | 'live_smtp' | 'sandbox_preview' = 'sandbox_preview';

  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.EMAIL_FROM || 'ANVESHA <onboarding@resend.dev>';
  const lowerTo = params.to.trim().toLowerCase();
  const isKnownTestEmail =
    /@(example\.com|example\.org|example\.net|test\.com|test\.local|fake\.com|anvesha\.test|mailinator\.com)$/i.test(
      lowerTo
    ) || lowerTo.endsWith('.local');

  if (!isKnownTestEmail && resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          html
        })
      });
      if (resp.ok) {
        deliveryMode = 'live_resend';
      }
    } catch {
      // Fallback to sandbox_preview when live provider rejects test addresses
    }
  } else if (!isKnownTestEmail && process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      await transporter.sendMail({
        from: fromEmail,
        to: params.to,
        subject: params.subject,
        html
      });
      deliveryMode = 'live_smtp';
    } catch {
      // Fallback to sandbox_preview when SMTP is unreachable or recipient bounces
    }
  }

  const entryId = `mail_${crypto.randomBytes(6).toString('hex')}`;
  const db = readDb();
  db.emailOutbox.unshift({
    id: entryId,
    to: params.to,
    subject: params.subject,
    category: params.category,
    deliveryMode,
    previewOtp: deliveryMode === 'sandbox_preview' ? params.otpCode : undefined,
    htmlSnippet: params.bodyText.slice(0, 240),
    htmlContent: html,
    sentAt: new Date().toISOString()
  });
  if (db.emailOutbox.length > 50) {
    db.emailOutbox = db.emailOutbox.slice(0, 50);
  }
  writeDb(db);

  return { deliveryMode, id: entryId };
}

export async function extractDocumentText(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ text: string; method: string }> {
  if (!buffer || buffer.length === 0) {
    throw new Error('Uploaded file is empty. Please choose a valid document.');
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.txt') || mimeType === 'text/plain') {
    const text = buffer.toString('utf-8').replace(/\0/g, '').trim();
    if (!text) {
      throw new Error(`"${fileName}" contains no readable text.`);
    }
    return { text, method: 'plain_text_utf8' };
  }
  if (
    lower.endsWith('.docx') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    const text = (result.value || '').trim();
    if (!text) {
      throw new Error(`No readable text could be extracted from "${fileName}".`);
    }
    return { text, method: 'mammoth_docx_parser' };
  }
  if (
    lower.endsWith('.pdf') ||
    mimeType === 'application/pdf' ||
    mimeType.startsWith('image/')
  ) {
    const targetMime = lower.endsWith('.pdf')
      ? 'application/pdf'
      : lower.endsWith('.png')
      ? 'image/png'
      : lower.endsWith('.webp')
      ? 'image/webp'
      : mimeType.startsWith('image/')
      ? mimeType
      : 'image/jpeg';
    const text = await extractTextFromDocumentViaGemini(
      buffer.toString('base64'),
      targetMime,
      fileName
    );
    if (!text) {
      throw new Error(
        `Could not extract readable text from "${fileName}". Try pasting the text or uploading a clearer PDF/PNG/JPG.`
      );
    }
    return { text, method: 'gemini_multimodal_ocr' };
  }
  throw new Error('Unsupported file format. Please upload PDF, DOCX, TXT, PNG, JPG, or WEBP.');
}

export async function dispatchWhatsAppTemplate(params: {
  phoneNumber: string;
  candidateName: string;
  jobTitle: string;
  customMessage?: string;
}): Promise<{
  sentViaCloudApi: boolean;
  clickToChatUrl: string;
  messagePreview: string;
  statusMessage: string;
}> {
  const cleanPhone = params.phoneNumber.replace(/[^\d+]/g, '');
  const digitsOnly = cleanPhone.replace(/\D/g, '');
  const targetDigits =
    digitsOnly.length === 10
      ? `91${digitsOnly}`
      : digitsOnly.length >= 11
      ? digitsOnly
      : (process.env.WHATSAPP_BUSINESS_NUMBER || '').replace(/\D/g, '');

  const messagePreview =
    params.customMessage ||
    `Namaste ${params.candidateName}! Your ANVESHA skill analysis report for "${params.jobTitle}" is ready. Log in to your ANVESHA dashboard to review your matched skills and roadmap.`;
  const clickToChatUrl = targetDigits
    ? `https://wa.me/${targetDigits}?text=${encodeURIComponent(messagePreview)}`
    : `https://wa.me/?text=${encodeURIComponent(messagePreview)}`;

  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (token && phoneId) {
    const resp = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone.replace(/^\+/, ''),
        type: 'text',
        text: { body: messagePreview }
      })
    });
    if (!resp.ok) {
      const errBody = await resp.text();
      throw new Error(`WhatsApp Cloud API error: ${errBody}`);
    }
    return {
      sentViaCloudApi: true,
      clickToChatUrl,
      messagePreview,
      statusMessage: 'Dispatched via Meta WhatsApp Cloud API.'
    };
  }

  return {
    sentViaCloudApi: false,
    clickToChatUrl,
    messagePreview,
    statusMessage:
      'WhatsApp Cloud API credentials are not configured; use the Click-to-Chat launch link below.'
  };
}

export function getIntegrationsStatus() {
  return {
    gemini: {
      configured: Boolean(getConfiguredGeminiKey()),
      label: 'Gemini AI Multi-Agent Engine'
    },
    email: {
      configured: Boolean(
        process.env.RESEND_API_KEY || (process.env.SMTP_HOST && process.env.SMTP_USER)
      ),
      provider: process.env.RESEND_API_KEY
        ? 'Resend'
        : process.env.SMTP_HOST
        ? 'SMTP'
        : 'Sandbox Outbox Preview'
    },
    whatsapp: {
      configured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      provider: 'Meta WhatsApp Business Cloud API'
    },
    telephony: {
      configured: Boolean(
        (process.env.EXOTEL_SID && process.env.EXOTEL_TOKEN) ||
          (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)
      ),
      provider: process.env.EXOTEL_SID
        ? 'Exotel'
        : process.env.TWILIO_ACCOUNT_SID
        ? 'Twilio'
        : 'Callback Queue (Awaiting Telephony Keys)'
    }
  };
}
