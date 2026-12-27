const CANONICAL_PUBLIC_ORIGIN = 'https://www.kitchen.example';
const PRODUCTION_HOSTS = new Set([
  'kitchen.example',
  'www.kitchen.example',
]);

const isLocalHostname = (hostname: string) =>
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname === '[::1]';

const getPortableOrigin = (candidateOrigin: string) => {
  const candidate = new URL(candidateOrigin);
  if (candidate.protocol !== 'http:' && candidate.protocol !== 'https:') {
    throw new Error('Public links require an HTTP or HTTPS origin.');
  }
  if (candidate.username || candidate.password) {
    throw new Error('Public links cannot contain credentials.');
  }

  if (PRODUCTION_HOSTS.has(candidate.hostname.toLowerCase())) {
    return new URL(CANONICAL_PUBLIC_ORIGIN);
  }

  if (candidate.protocol === 'http:' && !isLocalHostname(candidate.hostname)) {
    candidate.protocol = 'https:';
  }
  candidate.pathname = '/';
  candidate.search = '';
  candidate.hash = '';
  return candidate;
};

/**
 * Builds a fully-qualified menu URL that chat apps can recognize without
 * relying on a redirect or a relative navigation.
 */
export const buildPortableMenuUrl = (
  eventId: string,
  currentOrigin = CANONICAL_PUBLIC_ORIGIN,
) => {
  const url = getPortableOrigin(currentOrigin);
  url.pathname = '/menu';
  url.searchParams.set('event', eventId);
  return url.toString();
};
