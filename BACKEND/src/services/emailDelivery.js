async function sendEmailMessage({ to, subject, html, text }) {
  const googleUrl = process.env.OFM_GOOGLE_MAIL_WEBHOOK_URL;
  const googleSecret = process.env.OFM_GOOGLE_MAIL_WEBHOOK_SECRET;
  if (googleUrl || googleSecret) {
    if (!googleUrl || !googleSecret || googleSecret.length < 32) {
      const error = new Error('Google email delivery is not configured correctly.');
      error.code = 'EMAIL_DELIVERY_NOT_CONFIGURED';
      throw error;
    }
    const response = await fetch(googleUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: googleSecret, to, subject, html, text })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) {
      const error = new Error('Google could not send the verification email. Please try again later.');
      error.code = 'EMAIL_DELIVERY_FAILED';
      throw error;
    }
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OFM_EMAIL_FROM;
  if (!apiKey || !from) {
    const error = new Error('Email verification is not configured yet. Please try again later.');
    error.code = 'EMAIL_DELIVERY_NOT_CONFIGURED';
    throw error;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, text })
  });
  if (!response.ok) {
    const error = new Error('The verification email could not be sent. Please try again later.');
    error.code = 'EMAIL_DELIVERY_FAILED';
    throw error;
  }
}

module.exports = { sendEmailMessage };
