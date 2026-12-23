// Openings by name. Moves inside one of these lines are never marked as slips.
export const OPENINGS = `
Italian Game|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6
Two Knights Defense|e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7
Ruy Lopez|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6
Berlin Defense|e4 e5 Nf3 Nc6 Bb5 Nf6
Scotch Game|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6
Four Knights Game|e4 e5 Nf3 Nc6 Nc3 Nf6
Petrov Defense|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4
Philidor Defense|e4 e5 Nf3 d6 d4 exd4
Vienna Game|e4 e5 Nc3 Nf6
Bishop's Opening|e4 e5 Bc4 Nf6 d3
King's Gambit|e4 e5 f4 exf4 Nf3
Center Game|e4 e5 d4 exd4 Qxd4 Nc6
Sicilian Defense|e4 c5
Open Sicilian, Najdorf|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
Open Sicilian|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3
Open Sicilian|e4 c5 Nf3 e6 d4 cxd4 Nxd4
Alapin Sicilian|e4 c5 c3 d5 exd5 Qxd5 d4
Closed Sicilian|e4 c5 Nc3 Nc6 g3
French Defense|e4 e6 d4 d5 Nc3 Nf6
French Defense, Advance|e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3
French Defense, Exchange|e4 e6 d4 d5 exd5 exd5
Caro-Kann Defense|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5
Caro-Kann, Advance|e4 c6 d4 d5 e5 Bf5
Scandinavian Defense|e4 d5 exd5 Qxd5 Nc3 Qa5
Pirc Defense|e4 d6 d4 Nf6 Nc3 g6
Modern Defense|e4 g6 d4 Bg7
Alekhine Defense|e4 Nf6 e5 Nd5 d4 d6
Queen's Gambit|d4 d5 c4
Queen's Gambit Declined|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3
Queen's Gambit Accepted|d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4
Slav Defense|d4 d5 c4 c6 Nf3 Nf6 Nc3
London System|d4 d5 Bf4 Nf6 e3 c5 c3 Nc6
London System|d4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6
London System|d4 Nf6 Bf4 e6 e3
Colle System|d4 d5 Nf3 Nf6 e3 e6 Bd3
King's Indian Defense|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O
Nimzo-Indian Defense|d4 Nf6 c4 e6 Nc3 Bb4
Queen's Indian Defense|d4 Nf6 c4 e6 Nf3 b6
Dutch Defense|d4 f5
English Opening|c4 e5 Nc3 Nf6
English Opening|c4 c5
Réti Opening|Nf3 d5 c4
King's Indian Attack|Nf3 d5 g3 Nf6 Bg2`.trim().split('\n').map((row) => {
  const [name, moves] = row.split('|');
  return { name, moves: moves.split(' ') };
});

// Returns the opening's name and how many half-moves of the game follow a known line.
export function findOpening(sans) {
  let name = null, known = 0, longest = 0;
  for (const opening of OPENINGS) {
    let n = 0;
    while (n < opening.moves.length && opening.moves[n] === sans[n]) n++;
    known = Math.max(known, n);
    if (n === opening.moves.length && n > longest) { longest = n; name = opening.name; }
  }
  return { name, known };
}
