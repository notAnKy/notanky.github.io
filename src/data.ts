export type Link = { label: string; href: string };
export type Place = {
  id: string;
  group: string;
  name: string;
  line: string;
  fact?: string;
  color: string;
  links: Link[];
  shots: [file: string, alt: string][];
};

export const me = {
  name: 'Mohamed Ali Jemmali',
  email: 'jemmalimohamed0@gmail.com',
  github: 'https://github.com/notAnKy',
  portfolio: 'https://mohamed-ali-portfolio-omega.vercel.app/',
};

const gh = (repo: string) => `${me.github}/${repo}`;
const app = (repo: string): Link[] => [{ label: 'Download', href: `${gh(repo)}/releases/latest` }, { label: 'Code', href: gh(repo) }];

/** In road order. The road goes once around the planet: morning, sunset, night, sunrise. */
export const places: Place[] = [
  {
    id: 'home', group: 'Start', name: 'Home', color: '#ffd21f',
    line: 'Hi, I’m Mohamed Ali, a cybersecurity engineering student from Mahdia, Tunisia. I make Windows apps, security tools, games and websites.',
    fact: 'The road goes past all of them.',
    links: [{ label: 'Classic portfolio', href: me.portfolio }, { label: 'GitHub', href: me.github }], shots: [],
  },
  {
    id: 'disklens', group: 'Windows apps', name: 'DiskLens', color: '#19c9b5',
    line: 'Shows what is filling your disk, finds duplicates and junk, and frees up space safely.',
    fact: 'It scans 1.8 million files in about 8 seconds.',
    links: app('DiskLens'),
    shots: [['disklens-1', 'Folders by size next to a coloured map of the disk'], ['disklens-2', 'What can be removed safely'], ['disklens-3', 'Duplicate files']],
  },
  {
    id: 'postswap', group: 'Windows apps', name: 'PostSwap', color: '#ff6a2b',
    line: 'A fast API client like Postman, with no account. Your requests are plain files you can keep in git.',
    fact: 'The installer is under 5 MB.',
    links: app('postswap'),
    shots: [['postswap-1', 'A request and its JSON answer'], ['postswap-2', 'Three passing tests'], ['postswap-3', 'Dark mode']],
  },
  {
    id: 'gamescan', group: 'Windows apps', name: 'GameScan', color: '#8fdc22',
    line: 'An honest checkup for your gaming PC. Every change is explained, and every change can be undone.',
    fact: 'Drive through the scanner. Your taxi is fine.',
    links: app('gamescan'),
    shots: [['gamescan-1', 'Live processor, graphics card and memory use'], ['gamescan-2', 'Windows settings that help games'], ['gamescan-3', 'Network test']],
  },
  {
    id: 'site-x-ray', group: 'Security', name: 'Site X-ray', color: '#2f7bff',
    line: 'A browser extension that shows who is watching you on any website, with a grade from A to F.',
    fact: 'Those eyes are trackers. They follow you everywhere.',
    links: app('site-x-ray'),
    shots: [['xray-1', 'A shop drawn as a ribcage with a grade of C'], ['xray-2', 'The X-ray drawn over a real page'], ['xray-3', 'Two scans compared']],
  },
  {
    id: 'syn-flood', group: 'Security', name: 'SYN Flood IDPS', color: '#ff3b4e',
    line: 'Detects a denial-of-service attack with machine learning, then blocks the attacker by itself.',
    fact: 'The red balls are the attack. The dome is my detector.',
    links: [{ label: 'See the 3D slides', href: 'https://syn-flood-idps-presentation.vercel.app' }, { label: 'Code', href: gh('syn-flood-idps') }],
    shots: [['syn-1', 'The detector blocking the attacker'], ['syn-2', 'Seven models compared'], ['syn-3', 'Why a simple limit is not enough']],
  },
  {
    id: 'substitute-king', group: 'Games', name: 'The Substitute King', color: '#a855ff',
    line: 'A card game where you steal your enemy’s next move and hit him with it.',
    fact: 'Over 180 cards, three characters, and a story that goes on each time you die.',
    links: [{ label: 'Get the game', href: 'https://play-substitute-king.vercel.app' }, { label: 'itch.io', href: 'https://notanky.itch.io/the-substitute-king' }],
    shots: [['king-1', 'Title picture'], ['king-2', 'The gods offering their powers'], ['king-3', 'The shop between fights']],
  },
  {
    id: 'zombie-world', group: 'Games', name: 'Zombie World', color: '#6fdc3c',
    line: '3D zombie survival, alone or with up to three friends. Build a town and hold out against the hordes.',
    fact: 'You are in a taxi and they are on foot. You know what to do.',
    links: [{ label: 'Get the game', href: 'https://zombieworldweb.vercel.app' }],
    shots: [['zombie-1', 'Four players on a street at night'], ['zombie-2', 'The city'], ['zombie-3', 'The forest']],
  },
  {
    id: 'wraith', group: 'Games', name: 'Wraith: Hollow Spire', color: '#ff2f9e',
    line: 'Swing, glide and dive through a neon comic-book city, right in your browser.',
    fact: 'Best in Chrome or Edge on a computer.',
    links: [{ label: 'Play now', href: 'https://wraith-hollow-spire.vercel.app' }, { label: 'Code', href: gh('wraith-hollow-spire') }],
    shots: [['wraith-1', 'Swinging above a neon street'], ['wraith-2', 'Diving toward the city'], ['wraith-3', 'The towers']],
  },
  {
    id: 'fnhub', group: 'Web apps', name: 'FNHub', color: '#22b8ff',
    line: 'Everything Fortnite in one place: live item shop, player stats, cosmetics, map and news.',
    links: [{ label: 'Open', href: 'https://fortnitehub.vercel.app' }, { label: 'Code', href: gh('fortnitehub') }],
    shots: [['fnhub-1', 'The live item shop'], ['fnhub-2', 'The interactive map'], ['fnhub-3', 'Player stats']],
  },
  {
    id: 'game-library', group: 'Web apps', name: 'Game Library', color: '#ffb01f',
    line: 'Track, rate and review the games you play, and share your collection on a public profile.',
    links: [{ label: 'Open', href: 'https://game-library-cyan-ten.vercel.app' }, { label: 'Code', href: gh('game-library') }],
    shots: [['library-1', 'Popular games'], ['library-2', 'A personal library'], ['library-3', 'A public profile']],
  },
  {
    id: 'contact', group: 'Contact', name: 'Write to me', color: '#ff4a4a',
    line: 'I’m open to software and security engineering roles, and to good problems.',
    fact: 'There are 14 more projects in the classic portfolio.',
    links: [{ label: 'Send an email', href: `mailto:${me.email}` }, { label: 'CV', href: `${me.portfolio}resume.pdf` }, { label: 'More projects', href: `${me.portfolio}#more` }], shots: [],
  },
];
