/**
 * OFM Gmail OTP sender — deploy this file as a Google Apps Script web app.
 *
 * 1. Create a new Apps Script project while signed in to the Gmail account OFM
 *    should send from.
 * 2. Paste this file into Code.gs.
 * 3. In Project Settings > Script Properties, add:
 *      OFM_MAIL_WEBHOOK_SECRET = a long random secret (at least 32 characters)
 * 4. Deploy > New deployment > Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the web app URL into Render as OFM_GOOGLE_MAIL_WEBHOOK_URL.
 * 6. Store the same secret in Render as OFM_GOOGLE_MAIL_WEBHOOK_SECRET.
 *
 * The shared secret is checked before GmailApp is called. Never put it in the
 * frontend, source control, or a public document.
 */

function constantTimeEqual(left, right) {
  left = String(left || '');
  right = String(right || '');
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i += 1) {
    mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return mismatch === 0;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(event) {
  try {
    const properties = PropertiesService.getScriptProperties();
    const expectedSecret = properties.getProperty('OFM_MAIL_WEBHOOK_SECRET');
    if (!expectedSecret || expectedSecret.length < 32) {
      return jsonResponse({ success: false, message: 'Mail sender is not configured.' });
    }

    const payload = JSON.parse(event && event.postData && event.postData.contents || '{}');
    if (!constantTimeEqual(payload.secret, expectedSecret)) {
      return jsonResponse({ success: false, message: 'Unauthorised request.' });
    }

    const to = String(payload.to || '').trim();
    const subject = String(payload.subject || '').trim().slice(0, 180);
    const textBody = String(payload.text || '').slice(0, 10000);
    const htmlBody = String(payload.html || '').slice(0, 20000);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !subject || !textBody) {
      return jsonResponse({ success: false, message: 'Invalid email payload.' });
    }

    GmailApp.sendEmail(to, subject, textBody, {
      htmlBody: htmlBody || textBody,
      name: 'Our Farm Market'
    });
    return jsonResponse({ success: true });
  } catch (error) {
    console.error('OFM email delivery failed: ' + String(error && error.message || error));
    return jsonResponse({ success: false, message: 'Email delivery failed.' });
  }
}
