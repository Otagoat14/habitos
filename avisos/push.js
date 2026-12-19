// Envío de notificaciones Web Push sin librerías: firma VAPID (RFC 8292) y
// cifrado del mensaje aes128gcm (RFC 8291), todo con WebCrypto.

const enc = new TextEncoder();

export const b64d = s => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, c => c.charCodeAt(0));
};
export const b64e = u => btoa(String.fromCharCode(...new Uint8Array(u)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cat = (...a) => {
  const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of a) { o.set(x, i); i += x.length; }
  return o;
};
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

// Cifra el texto para la suscripción del celular. `fixed` solo se usa en las pruebas.
export async function encrypt(keys, text, fixed = {}) {
  const ua = b64d(keys.p256dh), auth = b64d(keys.auth);
  const local = fixed.local || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hmac(await hmac(auth, shared), cat(enc.encode('WebPush: info\0'), ua, asPub, new Uint8Array([1])));
  const salt = fixed.salt || crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
}

// Encabezado Authorization con la firma VAPID para el servicio push (Google, Apple…).
export async function vapid(endpoint, privJwk, pubB64, subject) {
  const aud = new URL(endpoint).origin;
  const head = b64e(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64e(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64e(sig)}, k=${pubB64}`;
}

// Envía un mensaje (objeto) a una suscripción. Devuelve el código HTTP del servicio push.
export async function send(sub, data, cfg, ttl = 4 * 3600) {
  const body = await encrypt(sub.keys, JSON.stringify(data));
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapid(sub.endpoint, cfg.privJwk, cfg.pub, cfg.subject),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'normal',
    },
    body,
  });
  return res.status;
}
