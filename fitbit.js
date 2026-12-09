/*
 * Optional Fitbit connection: OAuth 2.0 Authorization Code + PKCE, entirely in the browser.
 * No client secret is used or stored. Tokens stay on this phone (localStorage) and are
 * NOT included in backups. Pulls daily steps and active minutes (fairly + very active).
 * Docs: https://dev.fitbit.com/build/reference/web-api/developer-guide/authorization/
 */
import { FITBIT } from './config.js';

const TOKENS_KEY = 'beckyPoints.fitbit';
const PKCE_KEY = 'beckyPoints.fitbitPkce';
export const AUTHORIZE_URL = 'https://www.fitbit.com/oauth2/authorize';
export const TOKEN_URL = 'https://api.fitbit.com/oauth2/token';
export const REVOKE_URL = 'https://api.fitbit.com/oauth2/revoke';

export const isConfigured = () => Boolean(FITBIT.clientId && FITBIT.clientId.trim());

export function base64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** 64-character code verifier (RFC 7636 allows 43–128). */
export function makeVerifier() {
  const a = new Uint8Array(48);
  crypto.getRandomValues(a);
  return base64url(a);
}
export async function challengeFor(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}
export function redirectUri() {
  return FITBIT.redirectUri || (location.origin + location.pathname);
}
export function buildAuthorizeUrl({ clientId, redirect, challenge, state, scopes }) {
  const p = new URLSearchParams({
    response_type: 'code', client_id: clientId, redirect_uri: redirect,
    code_challenge: challenge, code_challenge_method: 'S256', scope: scopes.join(' '), state,
  });
  return AUTHORIZE_URL + '?' + p.toString();
}

function getTokens() {
  try { return JSON.parse(localStorage.getItem(TOKENS_KEY) || 'null'); } catch { return null; }
}
function setTokens(t) {
  localStorage.setItem(TOKENS_KEY, JSON.stringify({
    access_token: t.access_token, refresh_token: t.refresh_token, user_id: t.user_id,
    expires_at: Date.now() + (Number(t.expires_in) || 28800) * 1000,
  }));
}
export const isConnected = () => Boolean(getTokens());

export async function startAuth() {
  if (!isConfigured()) throw new Error('Fitbit is not set up in config.js yet.');
  const verifier = makeVerifier();
  const state = makeVerifier().slice(0, 24);
  // localStorage (not sessionStorage) so the redirect back can still find it.
  localStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, at: Date.now() }));
  location.assign(buildAuthorizeUrl({
    clientId: FITBIT.clientId.trim(), redirect: redirectUri(),
    challenge: await challengeFor(verifier), state, scopes: FITBIT.scopes,
  }));
}

export function hasRedirect() {
  const p = new URLSearchParams(location.search);
  return p.has('code') || (p.has('error') && p.has('state'));
}

async function tokenRequest(params) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: FITBIT.clientId.trim(), ...params }).toString(),
  });
  if (!res.ok) throw new Error('Fitbit said no (' + res.status + ').');
  return res.json();
}

export async function handleRedirect() {
  const p = new URLSearchParams(location.search);
  const saved = JSON.parse(localStorage.getItem(PKCE_KEY) || 'null');
  localStorage.removeItem(PKCE_KEY);
  history.replaceState(null, '', location.pathname + location.hash);
  if (p.get('error')) throw new Error(p.get('error_description') || p.get('error'));
  if (!saved || saved.state !== p.get('state')) throw new Error('The sign-in did not match. Please try Connect again.');
  const t = await tokenRequest({
    grant_type: 'authorization_code', code: p.get('code'), code_verifier: saved.verifier, redirect_uri: redirectUri(),
  });
  setTokens(t);
}

async function refresh() {
  const t = getTokens();
  if (!t?.refresh_token) throw new Error('Not connected.');
  setTokens(await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token }));
}

export function parseActivitySummary(json) {
  const s = json?.summary || {};
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return { steps: n(s.steps), activeMinutes: n(s.fairlyActiveMinutes) + n(s.veryActiveMinutes) };
}

/** Daily steps + active minutes for 'YYYY-MM-DD'. */
export async function fetchDay(dateKey) {
  if (!isConnected()) throw new Error('Not connected.');
  if (getTokens().expires_at < Date.now() + 60000) await refresh();
  const get = () => fetch('https://api.fitbit.com/1/user/-/activities/date/' + dateKey + '.json', {
    headers: { Authorization: 'Bearer ' + getTokens().access_token },
  });
  let res = await get();
  if (res.status === 401) { await refresh(); res = await get(); }
  if (!res.ok) throw new Error('Fitbit did not answer (' + res.status + ').');
  return parseActivitySummary(await res.json());
}

export async function disconnect() {
  const t = getTokens();
  localStorage.removeItem(TOKENS_KEY);
  if (!t) return;
  try {
    await fetch(REVOKE_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: t.refresh_token || t.access_token, client_id: FITBIT.clientId.trim() }).toString(),
    });
  } catch { /* best effort; local tokens are already gone */ }
}
