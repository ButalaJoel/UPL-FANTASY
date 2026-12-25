import { BRAND } from './brand';

/**
 * Privacy Policy and Cookie Policy text, shared by the web and phone apps so they never drift apart.
 *
 * DRAFT FOR LEGAL REVIEW. Written from what the code actually stores (Dec 2026): check it again whenever
 * the app starts collecting something new (analytics, push notifications, payments, phone numbers...).
 * If analytics or ads are ever added, the web app also needs an Accept / Reject / Manage cookie banner.
 */
export const LEGAL = {
  status: 'Draft for legal review',
  updated: '25 December 2026',
  /** Where privacy requests go, shown publicly. If null, the app points people to the self-serve buttons instead. */
  contactEmail: 'btljoel97@gmail.com' as string | null,
  privacyPath: '/privacy',
  cookiesPath: '/cookies',
  settingsPath: '/privacy-settings',
} as const;

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  /** Shown as a tappable email link under the text. */
  email?: string;
}

const contactLine = () =>
  LEGAL.contactEmail
    ? 'Email us with any question or request about your personal data. We answer within 30 days.'
    : 'A dedicated privacy email will be published here before the public launch. Until then you can download or delete your data yourself in Privacy settings, at any time.';

export const PRIVACY_POLICY: LegalSection[] = [
  {
    id: 'who',
    heading: 'Who we are',
    paragraphs: [
      `${BRAND.name} is a free fantasy football and football data app for the ${BRAND.league}, available at ${BRAND.webUrl} and as a phone app. ${BRAND.disclaimer}`,
      `${BRAND.name} decides how the personal data described here is used, which makes it the "data controller" under Uganda's Data Protection and Privacy Act, 2019 and its 2021 Regulations.`,
    ],
  },
  {
    id: 'collect',
    heading: 'What we collect',
    paragraphs: ['We only collect what the game needs. When you create an account and play, we store:'],
    bullets: [
      'Account: your name (shown publicly), your email address and your password. We never store the password itself, only a scrambled version (a bcrypt hash) that cannot be turned back into it.',
      'Profile choices: your avatar colour, an optional avatar picture link, your favourite club, the clubs and players you follow, and which alerts you want (your players, your clubs and gameweek reminders).',
      'Your fantasy game: team name, squad, captain and bench choices, transfers, chips, points and ranks, the leagues you create or join, and your Player of the Week and Team of the Week votes. Vote totals are public, but nobody is shown how you voted.',
      'In-app notifications we send you, and whether you have read them.',
      'Account records: when you joined, when you last signed in, and a security log of account events such as registering or changing your password.',
      'Password reset requests: a scrambled one-time code that expires after one hour.',
    ],
  },
  {
    id: 'not-collect',
    heading: 'What we do not collect',
    bullets: [
      'No advertising, no ad trackers and no analytics tools.',
      'No location, contacts, photos, camera or microphone access.',
      'No phone number, national ID or payment details. The game is free.',
      'We never sell or rent your personal data.',
    ],
  },
  {
    id: 'why',
    heading: 'Why we use it, and our lawful basis',
    bullets: [
      'To run your account and the fantasy game you signed up for: scoring, leagues, transfers and deadlines (needed to provide the service you asked for).',
      'To send the in-app alerts you switched on. You can turn them off in your profile and on the Club alerts page at any time (your consent).',
      'To keep the app secure: sign-in checks, limits on repeated attempts and the security log (our legitimate interest in protecting accounts).',
      'To answer you when you contact us about your data.',
    ],
    paragraphs: ['We do not use your data for any other purpose without asking you first.'],
  },
  {
    id: 'public',
    heading: 'What other people can see',
    paragraphs: [
      'Fantasy football is a public competition. Your name, avatar, team name, points, ranks and team selections (after each deadline) appear on league tables and team pages that other players can view. Your email address is never shown to other players.',
    ],
  },
  {
    id: 'sharing',
    heading: 'Who else handles your data',
    bullets: [
      'Render (render.com) hosts our server and database in Frankfurt, Germany. It processes data only to run the service for us, and keeps short-lived server logs (which can include your IP address) for security and troubleshooting.',
      'Google Fonts: the website loads its typefaces from Google, which receives your IP address and browser details when the font files download. No Google cookies are set.',
      'News pictures and any avatar picture link you add are loaded from the website they come from (for example upl.co.ug or fufa.co.ug). That site receives your IP address, as with any picture on the web.',
      'Sharing: when you tap a Share button, the app you pick (for example WhatsApp, Facebook or X) receives the text and link you share. Nothing is sent to them until you do.',
      'Authorities, only if Ugandan law requires it.',
    ],
  },
  {
    id: 'abroad',
    heading: 'Data stored outside Uganda',
    paragraphs: [
      'Our database is in Germany, which is covered by the EU General Data Protection Regulation, a level of protection at least equal to Uganda\'s Act. We transfer data there only so the app can work, as section 19 of the Act allows.',
    ],
  },
  {
    id: 'keep',
    heading: 'How long we keep it',
    bullets: [
      'Your account and game data: for as long as you keep your account.',
      'When you delete your account: your profile, fantasy teams, league memberships, votes and notifications are deleted straight away. Leagues you created stay for their other members without your name. Security log entries stay without anything that links them to you.',
      'Backups made by our host are overwritten within a short period after deletion.',
      'Password reset codes expire after one hour.',
    ],
  },
  {
    id: 'security',
    heading: 'How we protect it',
    bullets: [
      'All traffic between your device and our server is encrypted (HTTPS).',
      'Passwords are stored only as bcrypt hashes.',
      'On phones, your sign-in is kept in the secure Keychain (iPhone) or Keystore (Android).',
      'Only a small number of staff accounts can open the data tools, and each has only the permissions its job needs.',
    ],
  },
  {
    id: 'rights',
    heading: 'Your rights',
    paragraphs: ['Under the Data Protection and Privacy Act, 2019 you can:'],
    bullets: [
      'See the personal data we hold about you: use "Download my data" in Privacy settings.',
      'Correct it: edit your name, club and alerts in your profile.',
      'Delete it: use "Delete my account" in Privacy settings, on the website or in the phone app.',
      'Object to or withdraw consent for optional uses, such as alerts.',
      'Complain to the Personal Data Protection Office (PDPO) of Uganda, at pdpo.go.ug, if you think we have mishandled your data.',
    ],
  },
  {
    id: 'children',
    heading: 'Children',
    paragraphs: [
      'The Act treats anyone under 18 as a child. If you are under 18, please ask a parent or guardian to agree before you create an account. If we learn that a child has signed up without that consent, we will delete the account. Parents can contact us to ask for this.',
    ],
  },
  {
    id: 'changes',
    heading: 'Changes to this policy',
    paragraphs: ['If we change what we collect or why, we will update this page and its date, and tell signed-in players in the app before the change applies.'],
  },
  {
    id: 'contact',
    heading: 'Contact us',
    paragraphs: [contactLine()],
    email: LEGAL.contactEmail ?? undefined,
  },
];

export interface StoredItem {
  name: string;
  /** Essential items keep the app working; preference items only remember choices you made. */
  kind: 'Essential' | 'Preference';
  where: 'Website' | 'Phone app' | 'Website and phone app';
  purpose: string;
  lasts: string;
}

/** Everything the apps keep on your device. Keep in step with the code (grep localStorage / sessionStorage / storage.set). */
export const DEVICE_STORAGE: StoredItem[] = [
  { name: 'kiwanja.token', kind: 'Essential', where: 'Website and phone app', purpose: 'Keeps you signed in. On phones it is held in the secure Keychain or Keystore.', lasts: 'Until you sign out' },
  { name: 'upl.onboarded.v1', kind: 'Preference', where: 'Website and phone app', purpose: 'Remembers that you have seen the welcome screens, so they are not shown again.', lasts: 'Until you clear it' },
  { name: 'upl.statuses.seen.v1', kind: 'Preference', where: 'Website and phone app', purpose: 'Remembers which news stories (the circles at the top of News) you have already opened.', lasts: 'Until you clear it' },
  { name: 'upl.intro.v1', kind: 'Preference', where: 'Website', purpose: 'Plays the launch animation only once per visit.', lasts: 'Until you close the tab' },
  { name: 'kiwanja.server', kind: 'Preference', where: 'Phone app', purpose: 'A server address you typed in Settings (testing only).', lasts: 'Until you clear it' },
  { name: 'kiwanja.device', kind: 'Essential', where: 'Website', purpose: 'Data Ops only: a random label for the analyst\'s tablet, so match events can be traced to the device that recorded them.', lasts: 'Until you clear it' },
];

export const COOKIE_POLICY: LegalSection[] = [
  {
    id: 'short',
    heading: 'The short version',
    paragraphs: [
      `${BRAND.name} does not use cookies. We have no advertising or analytics, and nothing on our pages tracks you across other websites. That is why you do not see an "Accept all / Reject all" banner here.`,
    ],
  },
  {
    id: 'what',
    heading: 'What cookies and local storage are',
    paragraphs: [
      'Cookies are small files a website saves in your browser. Local storage does a similar job: it lets a site remember things on your own device. Phone apps have their own private storage. Privacy laws, including Uganda\'s Data Protection and Privacy Act, 2019, mean sites must ask before using these for anything that is not strictly needed, such as advertising or analytics.',
    ],
  },
  {
    id: 'use',
    heading: 'What we keep on your device',
    paragraphs: [
      'Instead of cookies, the app saves a few small items in your browser\'s local storage or your phone\'s secure storage. They are listed in the table below. None of them is shared with anyone else or used to track you, and we do not need your consent for them because they are either essential (keeping you signed in) or just remember a choice you made.',
    ],
  },
  {
    id: 'third',
    heading: 'Other websites',
    paragraphs: [
      'The website loads its fonts from Google Fonts, and news pictures from the sites that published them. Those requests do not set cookies, but the other site sees your IP address, as with any web request. See the Privacy Policy for details.',
    ],
  },
  {
    id: 'control',
    heading: 'Managing it',
    paragraphs: [
      'You can clear the remembered choices at any time from Privacy settings, or clear all site data in your browser\'s settings. Signing out removes your sign-in token.',
      'If we ever add analytics or anything else that is not essential, we will update this policy first and ask for your permission with Accept, Reject and Manage options before it runs.',
    ],
  },
];

/** Device storage keys that only remember choices: safe to clear without signing the user out. */
export const PREFERENCE_KEYS = DEVICE_STORAGE.filter((s) => s.kind === 'Preference' && s.name !== 'kiwanja.server').map((s) => s.name);
