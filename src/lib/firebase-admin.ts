import crypto from 'crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export interface DecodedIdToken {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  iat: number;
  exp: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  [key: string]: unknown;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

function parseMaxAge(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  return match ? Number(match[1]) : 3600;
}

async function getPublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${res.status})`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAge(res.headers.get('cache-control'));
  cachedCerts = certs;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(json) as T;
}

export const adminAuth = {
  async verifyIdToken(idToken: string): Promise<DecodedIdToken> {
    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid Firebase ID token format');
    }

    const [headerB64, payloadB64, signatureB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      throw new Error('Invalid Firebase ID token header');
    }

    let certs = await getPublicCerts(false);
    let certPem = certs[header.kid];
    if (!certPem) {
      certs = await getPublicCerts(true);
      certPem = certs[header.kid];
    }
    if (!certPem) {
      throw new Error('Unknown Firebase signing key ID');
    }

    const signedContent = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = Buffer.from(signatureB64, 'base64url');
    const isValid = crypto.verify('RSA-SHA256', signedContent, certPem, signature);
    if (!isValid) {
      throw new Error('Invalid Firebase ID token signature');
    }

    const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64);
    const nowSec = Math.floor(Date.now() / 1000);
    const projectId = firebaseConfig.projectId;
    const expectedIssuer = `https://securetoken.google.com/${projectId}`;

    const exp = Number(payload.exp);
    const iat = Number(payload.iat);
    const authTime = payload.auth_time !== undefined ? Number(payload.auth_time) : undefined;
    const sub = payload.sub;

    if (!Number.isFinite(exp) || exp <= nowSec) {
      throw new Error('Firebase ID token expired');
    }
    if (!Number.isFinite(iat) || iat > nowSec + 300) {
      throw new Error('Firebase ID token issued in the future');
    }
    if (authTime !== undefined && (!Number.isFinite(authTime) || authTime > nowSec + 300)) {
      throw new Error('Firebase ID token auth_time invalid');
    }
    if (payload.aud !== projectId) {
      throw new Error('Firebase ID token audience mismatch');
    }
    if (payload.iss !== expectedIssuer) {
      throw new Error('Firebase ID token issuer mismatch');
    }
    if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) {
      throw new Error('Firebase ID token subject invalid');
    }

    return {
      ...payload,
      uid: sub,
      sub,
      aud: projectId,
      iss: expectedIssuer,
      iat,
      exp,
      auth_time: authTime,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      email_verified:
        typeof payload.email_verified === 'boolean' ? payload.email_verified : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    };
  },
};
