import { z } from 'zod';

interface Platform {
  hosts: string[];
  /** The page's full address from the parts of a pasted link, or null when it is not a shop's page. */
  fromLink: (path: string[], query: URLSearchParams) => string | null;
  fromUsername: (name: string) => string | null;
  error: string;
}

const instagram = (name = '') =>
  // Letters, numbers, _ and single dots inside, 30 at most: Instagram's own rule.
  /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{1,30}$/i.test(name) &&
  !/^(p|reels?|stories|explore|tv|share|accounts|direct)$/i.test(name)
    ? `https://www.instagram.com/${name.toLowerCase()}/`
    : null;

const facebook = (name = '') =>
  /^[a-z0-9.-]{1,80}$/i.test(name) &&
  !/^(.*\.php|watch|groups|events|reels?|stories|photos?|videos|marketplace|hashtag|gaming|help|login|share|sharer|people|pages|p)$/i.test(name)
    ? `https://www.facebook.com/${name}`
    : null;

const youtube = (name = '') =>
  // Handles can be in any language; a link has those letters as %E0%A6…
  /^(?:[\p{L}\p{M}\p{N}._-]|%[0-9a-f]{2}){1,270}$/iu.test(name)
    ? new URL(`https://www.youtube.com/@${name}`).href
    : null;

const x = (name = '') =>
  /^\w{1,15}$/.test(name) && !/^(i|home|search|explore|hashtag|intent|share|settings)$/i.test(name)
    ? `https://x.com/${name}`
    : null;

const PLATFORMS = {
  instagram: {
    hosts: ['instagram.com'],
    fromLink: ([name]) => instagram(name),
    fromUsername: instagram,
    error: 'Enter your Instagram username, or paste the link of your profile.',
  },
  facebook: {
    hosts: ['facebook.com', 'fb.com'],
    fromLink: ([first, second, third], query) => {
      const isPart = (part = '') => /^[\w.%-]+$/.test(part);
      const id = query.get('id') ?? '';
      if (first === 'profile.php') {
        return /^\d+$/.test(id) ? `https://www.facebook.com/profile.php?id=${id}` : null;
      }
      // "Share profile" in the app gives /share/AbC123/. With one more part it is a post or a video.
      if (first === 'share') {
        return isPart(second) && !third ? `https://www.facebook.com/share/${second}/` : null;
      }
      if (first === 'p') return isPart(second) ? `https://www.facebook.com/p/${second}/` : null;
      if (first === 'people' || first === 'pages') {
        return isPart(second) && /^\d+$/.test(third ?? '')
          ? `https://www.facebook.com/${first}/${second}/${third}/`
          : null;
      }
      return facebook(first);
    },
    fromUsername: facebook,
    error: 'Enter your Facebook page username, or paste the link of your page.',
  },
  youtube: {
    hosts: ['youtube.com'],
    fromLink: ([first = '', second = '']) => {
      if (first.startsWith('@')) return youtube(first.slice(1));
      return /^(channel|c|user)$/.test(first) && /^[\w.%-]+$/.test(second)
        ? `https://www.youtube.com/${first}/${second}`
        : null;
    },
    fromUsername: youtube,
    error: 'Enter your YouTube handle, or paste the link of your channel (not of a video).',
  },
  x: {
    hosts: ['x.com', 'twitter.com'],
    fromLink: ([name]) => x(name),
    fromUsername: x,
    error: 'Enter your X username, or paste the link of your profile.',
  },
} satisfies Record<string, Platform>;

const parseUrl = (text: string) => {
  const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return URL.canParse(url) ? new URL(url) : null;
};

function pageAddress(platform: Platform, text: string): string | null {
  const isLink = text.includes('/') || platform.hosts.includes(text.toLowerCase().replace(/^www\./, ''));
  if (!isLink) return platform.fromUsername(text.replace(/^@/, ''));
  const url = parseUrl(text);
  if (!url || !platform.hosts.includes(url.hostname.replace(/^(www|m|web|mobile)\./, ''))) return null;
  return platform.fromLink(url.pathname.split('/').filter(Boolean), url.searchParams);
}

/** http(s) only: this becomes a link on the customer's card. */
function websiteAddress(text: string): string | null {
  const url = parseUrl(text);
  return url && /^[^.].*\.[^.]{2,}$/.test(url.hostname) && !url.username && !url.password ? url.href : null;
}

const link = (toAddress: (text: string) => string | null, error: string) =>
  z
    .string()
    .trim()
    .max(500, 'This link is too long.')
    .transform((text, ctx) => {
      const address = toAddress(text);
      if (address) return address;
      ctx.addIssue({ code: 'custom', message: error });
      return z.NEVER;
    })
    .optional();

const pageOf = (platform: Platform) => link((text) => pageAddress(platform, text), platform.error);

/** Takes a username or a pasted link for each platform, and keeps the full https address. */
export const socialLinksSchema = z.strictObject({
  instagram: pageOf(PLATFORMS.instagram),
  facebook: pageOf(PLATFORMS.facebook),
  youtube: pageOf(PLATFORMS.youtube),
  x: pageOf(PLATFORMS.x),
  /** A website, or a page on any other platform. */
  website: link(websiteAddress, 'Paste the full link, like https://momoshop.in'),
});

export type SocialLinks = z.infer<typeof socialLinksSchema>;
