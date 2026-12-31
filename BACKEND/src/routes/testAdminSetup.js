const express = require('express');
const { ownerSetup } = require('../controllers/authController');
const { createRateLimiter } = require('../middleware/security');

const router = express.Router();
const setupLimiter = createRateLimiter({
  windowMs: 60 *  60 * 1000,
  max: 3,
  message: 'Setup attempts are temporarily locked. Please wait and try again.'
});

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>OFM Testing — Administrator Setup</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#f4f7f2;color:#17251b;font:16px system-ui,-apple-system,sans-serif;display:grid;place-items:center;padding:22px}
main{width:min(100%,440px);background:#fff;border:1px solid #dce6dc;border-radius:18px;padding:26px;box-shadow:0 12px 36px #19351b12}
h1{font-size:24px;margin:0 0 8px}p{color:#526356;line-height:1.5}.tag{display:inline-block;background:#e8f3e8;color:#245b2d;padding:5px 10px;border-radius:20px;font-size:12px;font-weight:700}
label{display:block;font-weight:650;margin:18px 0 7px}input{width:100%;padding:13px;border:1px solid #bdcbbd;border-radius:9px;font:inherit}button{width:100%;margin-top:22px;border:0;border-radius:10px;background:#236b35;color:white;padding:14px;font:inherit;font-weight:700}button:disabled{opacity:.6}#status{min-height:24px;margin-top:14px;font-size:14px}small{display:block;color:#667569;margin-top:16px}
</style>
</head>
<body><main>
<span class="tag">TEST ENVIRONMENT ONLY</span>
<h1>Create the test administrator</h1>
<p>This creates an administrator in OFM's separate testing database. It does not change the live OFM account.</p>
<form id="setup">
<label for="setupKey">Private setup key</label>\n<input id="setupKey" type="password" autocomplete="off" required>\n<label for="password">New test password</label>
<input id="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required>
<label for="confirm">Confirm test password</label>
<input id="confirm" type="password" minlength="12" maxlength="128" autocomplete="new-password" required>
<button id="submit" type="submit">Create test administrator</button>
<div id="status" role="status" aria-live="polite"></div>
</form>
<small>Use a password different from your live OFM password. Minimum 12 characters.</small>
</main>
<script>
const token=location.hash.slice(1);
history.replaceState(null,'',location.pathname);
const form=document.getElementById('setup'),status=document.getElementById('status'),button=document.getElementById('submit');

form.addEventListener('submit',async e=>{
 e.preventDefault();
 const setupKey=document.getElementById('setupKey').value;\n const password=document.getElementById('password').value;
 const confirm=document.getElementById('confirm').value;
 if(password.length<12){status.textContent='Use at least 12 characters.';return;}
 if(password!==confirm){status.textContent='The passwords do not match.';return;}
 if(!setupKey || setupKey.length<32){status.textContent='Enter the private setup key configured in the testing service.';return;}
 button.disabled=true;status.textContent='Creating your test administrator…';
 try{
  const response=await fetch('/_test-admin/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({setupKey,password})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.message||'Setup could not be completed.');
  status.textContent='Test administrator created. You can now sign in to the testing OFM service.';
  form.querySelectorAll('input').forEach(input=>input.value='');
 }catch(error){status.textContent=error.message;button.disabled=false;}
});
</script></body></html>`;

router.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store, max-age=0');
  res.set('Referrer-Policy', 'no-referrer');
  res.type('html').send(page);
});

router.post('/setup', setupLimiter, (req, res, next) => {
  const origin = req.get('origin');
  if (origin && origin !== 'https://ofm-testing-backend.onrender.com') {
    return res.status(403).json({ message: 'Setup request was rejected.' });
  }
  return ownerSetup(req, res, next);
});

module.exports = router;
