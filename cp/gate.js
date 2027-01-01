(() => {
  'use strict';

  const SALT_B64 = 'EOEcrL/gqUnP6RfJ42JoAg==';
  const HASH_B64 = 'SSM0t56Zrfk6vKRvwLngIDPHf+KXlnp0Eg8UlUsaTo0=';
  const ITERATIONS = 210000;
  const STORE_KEY = 'observatory-unlocked-v1';

  const gate = document.getElementById('gate');
  const form = document.getElementById('gate-form');
  const app = document.getElementById('app');
  const input = document.getElementById('gate-pass');
  const eye = document.getElementById('gate-eye');
  const submit = document.getElementById('gate-submit');
  const msg = document.getElementById('gate-msg');
  if (!gate || !form || !app || !input || !submit || !msg) return;

  const b64ToBytes = b64 => {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  const equalBytes = (a, b) => {
    if (!a || !b || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  };

  async function derive(passphrase) {
    if (!window.crypto || !window.crypto.subtle) throw new Error('Secure verification is unavailable in this browser.');
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(passphrase),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: b64ToBytes(SALT_B64), iterations: ITERATIONS, hash: 'SHA-256' },
      material,
      256
    );
    return new Uint8Array(bits);
  }

  let unlocked = false;
  function openApp() {
    if (unlocked) return;
    unlocked = true;
    document.documentElement.dataset.unlocked = '1';
    gate.hidden = true;
    app.hidden = false;
    window.dispatchEvent(new Event('observatory:unlock'));
  }

  function setMsg(text, isError) {
    msg.textContent = text;
    msg.classList.toggle('error', !!isError);
  }

  function setBusy(busy) {
    input.disabled = busy;
    if (eye) eye.disabled = busy;
    submit.disabled = busy;
    submit.textContent = busy ? 'Verifying…' : 'Unlock dashboard';
    gate.classList.toggle('is-busy', busy);
  }

  let stored = false;
  try {
    stored = localStorage.getItem(STORE_KEY) === '1' || sessionStorage.getItem(STORE_KEY) === '1';
    if (stored) localStorage.setItem(STORE_KEY, '1');
  } catch (e) {}
  if (stored) {
    openApp();
    return;
  }

  if (eye) {
    eye.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show));
      eye.setAttribute('aria-label', show ? 'Hide passphrase' : 'Show passphrase');
      eye.title = show ? 'Hide passphrase' : 'Show passphrase';
      input.focus();
    });
  }

  input.addEventListener('input', () => {
    if (msg.textContent) setMsg('', false);
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (submit.disabled) return;
    const passphrase = input.value.trim();
    if (!passphrase) {
      setMsg('Enter the passphrase to continue.', true);
      input.focus();
      return;
    }
    setBusy(true);
    setMsg('Verifying locally…', false);
    try {
      const digest = await derive(passphrase);
      if (equalBytes(digest, b64ToBytes(HASH_B64))) {
        try {
          localStorage.setItem(STORE_KEY, '1');
          sessionStorage.removeItem(STORE_KEY);
        } catch (err) {}
        setMsg('', false);
        setBusy(false);
        openApp();
        return;
      }
      setBusy(false);
      input.value = '';
      setMsg('Incorrect passphrase. Try again.', true);
      form.classList.remove('shake');
      void form.offsetWidth;
      form.classList.add('shake');
      input.focus();
    } catch (err) {
      setBusy(false);
      setMsg(err && err.message ? err.message : 'Could not verify the passphrase.', true);
    }
  });

  requestAnimationFrame(() => input.focus());
})();
