// The Quire mark: a gathering of two sheets, the front one with a vermilion
// folded corner, set on ink.

export const BRAND = {
  ink: '#1b1a17',
  paper: '#efebe2',
  paperBack: '#bdb6a8',
  vermilion: '#d4553a',
};

export function brandSvg({ tile = true } = {}) {
  const { ink, paper, paperBack, vermilion } = BRAND;
  const front = tile ? paper : ink;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">` +
    (tile ? `<rect x="4" y="4" width="120" height="120" rx="26" fill="${ink}"/>` : '') +
    // The sheet behind, offset up and to the right.
    `<path d="M51 22h35l16 16v51a3 3 0 0 1-3 3H51a3 3 0 0 1-3-3V25a3 3 0 0 1 3-3z" fill="${tile ? paperBack : '#8a857c'}"/>` +
    // A cut around the front sheet keeps the two apart.
    `<path d="M37 32h37.7l18.3 18.3V103a7 7 0 0 1-7 7H37a7 7 0 0 1-7-7V39a7 7 0 0 1 7-7z" fill="${tile ? ink : '#ffffff'}"/>` +
    `<path d="M37 36h35l16 16v51a3 3 0 0 1-3 3H37a3 3 0 0 1-3-3V39a3 3 0 0 1 3-3z" fill="${front}"/>` +
    `<path d="M72 36v13a3 3 0 0 0 3 3h13z" fill="${vermilion}"/>` +
    `</svg>`
  );
}
