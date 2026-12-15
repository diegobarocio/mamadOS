// PostHog: solo los eventos del juego. Sin autocapture, sin grabación, sin pageviews.
// La clave y el host vienen de variables de entorno (VITE_POSTHOG_KEY / VITE_POSTHOG_HOST).
import posthog from 'posthog-js';

const KEY = import.meta.env.VITE_POSTHOG_KEY;
const HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';
export const DISTINCT_ID = 'beto'; // un solo jugador

export const enabled = Boolean(KEY);
let ready = false;

export function initAnalytics() {
  if (ready) return;
  ready = true;
  if (!enabled) {
    if (import.meta.env.DEV) console.info('[posthog] sin VITE_POSTHOG_KEY: los eventos solo se imprimen aquí');
    return;
  }
  posthog.init(KEY, {
    api_host: HOST,
    bootstrap: { distinctID: DISTINCT_ID, isIdentifiedID: true }, // id fijo, sin $identify ni id anónimo
    person_profiles: 'identified_only',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    enable_heatmaps: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    disable_conversations: true,
    request_batching: false, // el widget lee el último wey_estado: que llegue de inmediato
    persistence: 'localStorage'
  });
}

export function track(name, props) {
  if (import.meta.env.DEV) console.info('[posthog]', name, props || '');
  if (!enabled) return;
  try { posthog.capture(name, props); } catch { /* el juego no depende de PostHog */ }
}
