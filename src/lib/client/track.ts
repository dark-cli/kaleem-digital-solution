// The landing pages' funnel events (docs: LANDING_PAGES.md "Analytics"). One call, track(event, data), for every
// event; where it goes is a provider set once. The default provider does nothing: no analytics tool is chosen yet
// (the owner decides). With ?track=console in the address, or localStorage 'kaleem-track' = 'console', every event
// is written to the browser's console, for testing.
//
// To plug a tool in later, set a provider in a page's script before the first event, for example:
//   setTrackProvider((event, data) => window.dataLayer?.push({ event, ...data }));   // Google Tag Manager
//   setTrackProvider((event, data) => window.plausible?.(event, { props: data }));  // Plausible
// Never put a name or a phone number in an event: only steps, choices and tags.

export type TrackEvent =
  | 'page_opened' // a landing page opened (with its source tags)
  | 'cta_tapped' // a main button tapped ({where})
  | 'choice_tapped' // Kaleem's hero card tapped ({need})
  | 'form_started' // the first answer given
  | 'form_restored' // answers kept from an earlier visit were shown
  | 'form_reset' // "Start over"
  | 'step_done' // a step finished ({step, of})
  | 'phone_entered' // a phone we can call: the lead is now saved on the server
  | 'form_submitted' // the last button pressed and the lead sent
  | 'demo_refused' // The Bear: demo.kaleem.dev refused ({kind})
  | 'demo_opened' // The Bear: the browser sent on to the test clinic
  | 'went_to_bear' // Kaleem: a clinic choice went on to The Bear's page
  | 'contact_tapped'; // WhatsApp, a call or mail ({how, where})

export type TrackData = Record<string, string | number | boolean>;
export type TrackProvider = (event: TrackEvent, data: TrackData) => void;

const noProvider: TrackProvider = () => {};
const consoleProvider: TrackProvider = (event, data) => console.info('[track]', event, data);

let provider: TrackProvider = noProvider;
let base: TrackData = {};

function wantsConsole(): boolean {
  try {
    return new URLSearchParams(location.search).get('track') === 'console' || localStorage.getItem('kaleem-track') === 'console';
  } catch {
    return false;
  }
}

/** Sets where events go (an analytics tool's call). */
export function setTrackProvider(p: TrackProvider): void {
  provider = p;
}

/** Data every event carries: the page, its language and the source tags. */
export function setTrackBase(data: TrackData): void {
  base = { ...base, ...data };
  if (provider === noProvider && wantsConsole()) provider = consoleProvider;
}

/** Sends one funnel event; never throws, never blocks the page. */
export function track(event: TrackEvent, data: TrackData = {}): void {
  try {
    provider(event, { ...base, ...data });
  } catch {
    // an analytics tool's failure is never the visitor's problem
  }
}
