const nodemailer = require('nodemailer');

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createSmtpTransporter() {
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function escapeHtml(val = '') {
  return String(val || '').replace(/[<>&"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[ch] || ch));
}

async function sendOtpEmail(toEmail, name, otp) {
  if (!isSmtpConfigured()) {
    return { sent: false, channel: 'unconfigured' };
  }

  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'mows22723@gmail.com';
  const fromName = process.env.SMTP_FROM_NAME || 'MOWS Kids Clothing';
  const safeName = escapeHtml(name || 'Parent');

  const html = `
    <div style="font-family:Arial,sans-serif;background:#FFF9EB;padding:24px;color:#09226C;">
      <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:24px;border:1px solid #e5e7eb;">
        <h2 style="margin:0 0 8px;color:#09226C;">MOWS Kids Clothing</h2>
        <p style="font-size:14px;line-height:1.5;">Hi ${safeName},</p>
        <p style="font-size:14px;line-height:1.5;">Use this 6-digit OTP to verify your email and complete your MOWS account registration:</p>
        <div style="margin:18px 0;padding:14px;background:#FFF4D6;border-radius:12px;text-align:center;font-size:28px;font-weight:bold;letter-spacing:6px;color:#09226C;">${otp}</div>
        <p style="font-size:12px;color:#475569;">This code expires in 10 minutes. If you did not request this, you can safely ignore this email.</p>
      </div>
    </div>
  `;

  try {
    const transporter = createSmtpTransporter();
    await transporter.sendMail({
      from: `${fromName} <${fromEmail}>`,
      to: toEmail,
      subject: `Your MOWS Verification Code: ${otp}`,
      html,
    });
    return { sent: true, channel: 'smtp' };
  } catch (err) {
    console.error('SMTP OTP send failed:', err.message);
    return { sent: false, channel: 'smtp' };
  }
}

async function sendCampaignEmail({
  toEmail,
  name,
  subject,
  heading,
  message,
  campaignType = 'offer',
  couponCode = '',
  ctaLabel = 'Shop Now',
  ctaUrl = 'https://www.mows.co.in/shop',
}) {
  if (!isSmtpConfigured()) {
    return { sent: false, channel: 'preview' };
  }

  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'mows22723@gmail.com';
  const fromName = process.env.SMTP_FROM_NAME || 'MOWS Kids Clothing';
  const safeName = escapeHtml(name || 'MOWS Parent');
  const safeHeading = escapeHtml(heading || subject);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');
  const badgeLabel = campaignType === 'new_arrival' ? 'NEW ARRIVALS DROP' : 'SPECIAL STORE OFFER';
  const fullUrl = /^https?:\/\//i.test(ctaUrl)
    ? ctaUrl
    : `https://www.mows.co.in${String(ctaUrl || '/shop').startsWith('/') ? ctaUrl : `/${ctaUrl}`}`;

  const html = `
    <div style="font-family:Arial,sans-serif;background:#FFF9EB;padding:24px;color:#09226C;">
      <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border-radius:18px;padding:28px;border:1px solid #e5e7eb;">
        <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#FEB50D;color:#09226C;font-size:11px;font-weight:bold;letter-spacing:1px;">${badgeLabel}</span>
        <h2 style="margin:14px 0 8px;color:#09226C;font-size:24px;">${safeHeading}</h2>
        <p style="font-size:14px;line-height:1.6;">Hi ${safeName},</p>
        <p style="font-size:14px;line-height:1.6;color:#1e293b;">${safeMessage}</p>
        ${
          couponCode
            ? `<div style="margin:16px 0;padding:12px 16px;background:#FFF4D6;border:1px dashed #FEB50D;border-radius:12px;text-align:center;">
                 <div style="font-size:11px;font-weight:bold;color:#09226C;text-transform:uppercase;">Use Coupon Code</div>
                 <div style="font-size:22px;font-weight:bold;letter-spacing:3px;color:#09226C;margin-top:4px;">${escapeHtml(couponCode)}</div>
               </div>`
            : ''
        }
        <div style="margin:22px 0 10px;">
          <a href="${escapeHtml(fullUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#09226C;color:#FFFFFF;font-size:13px;font-weight:bold;text-decoration:none;">${escapeHtml(ctaLabel || 'Explore MOWS')}</a>
        </div>
        <p style="font-size:11px;color:#64748b;margin-top:18px;">MOWS Kids Clothing · <a href="https://www.mows.co.in" style="color:#09226C;">www.mows.co.in</a></p>
      </div>
    </div>
  `;

  try {
    const transporter = createSmtpTransporter();
    await transporter.sendMail({
      from: `${fromName} <${fromEmail}>`,
      to: toEmail,
      subject,
      html,
    });
    return { sent: true, channel: 'smtp' };
  } catch (err) {
    console.error('SMTP campaign send failed:', err.message);
    return { sent: false, channel: 'smtp', error: err.message };
  }
}

module.exports = {
  isSmtpConfigured,
  sendOtpEmail,
  sendCampaignEmail,
};
