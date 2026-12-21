// One place for analytics events. No vendor is wired in yet; PostHog plugs in here later.
export function track(event, props = {}) {
  if (import.meta.env.DEV) console.debug('[track]', event, props);
}
