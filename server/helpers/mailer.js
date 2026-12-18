const nodemailer = require('nodemailer');

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

async function sendOtpEmail(toEmail, name, otp) {
  if (!isSmtpConfigured()) {
    return { sent: false, channel: 'unconfigured' };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'mows22723@gmail.com';
  const fromName = process.env.SMTP_FROM_NAME || 'MOWS Kids Clothing';
  const safeName = String(name || 'Parent').replace(/[<>&"]/g, '');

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
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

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

module.exports = {
  isSmtpConfigured,
  sendOtpEmail,
};
