// Sixteenths. Each | starts a bar in octave 4; < > move an octave, +/- sharpen/flatten,
// r rests and ~ scoops into a note. Bass alternates two riffs: R/8 root/octave, chord
// degrees, p upper neighbour, < > approach the next root. Comp: x stab, 1–6 broken chord.
// _ ties and - rests. Drum lanes: kick, snare/clap/ghost/toms, closed/open hat.

export const menuSongs = {
  // Title — Strike the Match
  title: { bpm: 128, swing: .04, lead: 'brass', comp: 'keys', bass: 'slap', form: 'ABCA', sections: {
    A: { chords: 'Dm9 Bbmaj7 Fmaj7 C9 Dm9 Bbmaj7 Gm7 A7',
      lead: 'd2r2~a5g1f2g2a2|>c3<a1r2f4d2f2g2|a2r1a1>c2d2~e4d2c2|g6e2r2d2e2g2|d2r2~a5g1f2g2a2|>d3c1r2<a4f2g2a2|b-3a1g2d2f3g1a2b-2|a4e2c+2~a6r2',
      bass: 'R_-R--5--8-75-R-', turn: 'R__-R-8--5-35--<', comp: 'x__---x_--x--x_-', drums: 'k---k--kk---k-k-/----s-------s--g/h-xhh-o-h-xhh-o-' },
    B: { chords: 'Bbmaj7 C6 Am7 Dm9 Bbmaj7 C6 A7 A7',
      lead: 'r2f2a2>c2d6c2|>e4d2c2<g6r2|r2e2g2a2>~c4<a2g2|a8r2d2e2f2|d2f2a2>c2d2<f2g2a2|>c3d1e2g2e4d2c2|c+4e4g3a1b-2a2|>~e6c+2<a4r4',
      bass: 'R__-5--R8__-5-3-', turn: 'R_--8-R--5-R3-5<', comp: 'x_____--x___--x-', drums: 'k-----k-k--k----/----s--g----s---/h-h-h-xhh-h-h-o-' },
    C: { voice: 'wire', chords: 'Dm7 Dm7 Bbmaj7 A7 Dm7 F6 Gm9 A7',
      lead: 'r4d1e1f2a2r2f4|r2a1g1f2e2d4r4|r4d1f1g2a2r2>c4|>~c+4<a4e4r4|d1e1f1g1a2>c2d2r2<a2g2|f2a2>c2d2e4c4|b-4a2g2d2f2g2b-2|a3g1e2c+2<a4r4',
      bass: 'R--R-R-8--5-R---', turn: 'R-R--8-75---3-5<', comp: '1-3-2-4-3-2-4-3-', drums: 'k--k--k---k-----/--------s-----tT/h--h--h-h--h--o-' } } },
  // Character select — Take Your Pick
  select: { bpm: 111, swing: .14, lead: 'clav', comp: 'organ', bass: 'rubber', form: 'ABC', sections: {
    A: { chords: 'Gm9 C9 Gm9 C9 Ebmaj7 Dm7 Cm9 D7',
      lead: 'r2d2g1a1b-2r3g1f2d2|e3g1r2c2d2e2g2r2|r2d2g1a1b-2r3>c1d2<f2|~e4r2d2c4r4|g1a1b-2g2r2f2g2b-2>d2|>c3<a1f2r2d4a4|g2e-1d1c4r2d2e-2g2|f+3a1r2>c2<a4r4',
      bass: 'R--5-R-7R_--8-5-', turn: 'R_-R-8-7-5-gR-3<', comp: '--x--x_---x---x-', drums: 'k--k--k---k---k-/----c--g-g--c---/h-xxh-h-x-hxh-o-' },
    B: { voice: 'reed', chords: 'Ebmaj7 F6 Dm7 Gm9 Cm7 F7 Bbmaj7 D7',
      lead: '~b-6g2r2f2g2b-2|>c4<a2f2g4a4|f6d2r2c2d2f2|g3a1b-4>d4r4|>~e-4d2c2<b-4g4|a6g2f2g2a2>c2|>d2c1<b-1r2a2b-4>d2f2|>~f+6d2c2<a2r4',
      bass: 'R_--3-5--7-R8-5-', turn: 'R__-5--R3-5---8<', comp: 'x__---x--x__---x', drums: 'k-----k-k--k----/----s-------s-g-/h-h-h-o-h-h-h-xx' },
    C: { voice: 'keys', chords: 'Gm7 Bb6 C9 D7 Gm9 F6 Ebmaj7 D7',
      lead: 'd2r1g1b-2d2r4f2g2|a2b-1a1f2r2d6r2|c2r1e1g2c2r4d2e2|f+2g1a1r2>d2<a4r4|b-1a1g2d2r2g1a1b-2>d4|>c4r2<a2g2f2d2c2|<b-2>d2e-2f2g3a1b-2>c2|a4f+2d2c2<a2r4',
      bass: 'R-5--8-R--3-5-7-', turn: 'R-5--8-75-R---g<', comp: '--x---x-x----x--', drums: 'k--k----k-k----k/----c-----g-c--g/h-xxh-hxh-xxh-o-' } } },
};

export const stageSongs = [
  // Neon Docks — After Hours
  { bpm: 124, swing: .09, lead: 'reed', comp: 'keys', bass: 'rubber', form: 'ABC', sections: {
    A: { chords: 'Em9 A9 Em9 A9 Cmaj7 Bm7 Am9 B7',
      lead: 'r3b1>d2e2r2g2e2d2|>c+3<b1a2r2e4g2a2|r3b1>d2e2r2g2a2g2|>~e6c+2r2<b2a2e2|g3a1b2>d2e4<b4|>d3<b1r2a2f+4d4|e2g2a2b2>c3<b1a2g2|f+4d+2f+2b4r4',
      bass: 'R_--85-R--7-R-5-', turn: 'R--gR-5-8_7-5--<', comp: '--x_-x----x_-x--', drums: 'k---k---k--kk---/----c--g----c---/h-o-x-hxh-o-x-hx' },
    B: { voice: 'keys', chords: 'Em7 G6 A9 Cmaj7 Em7 G6 A9 B7',
      lead: 'e2b1a1g2e2r6d2|g2b1a1g2d2r2b2a2g2|a2>e1d1c+2<a2r6e2|g3a1b2>d2c4r4|e2b1a1g2e2r2>d2e2g2|>~a4g2d2<b6r2|>c+2e2f+2e2d2c+2<a2b2|>d+6<b2a4r4',
      bass: 'R--R-7-R--5-3-5-', turn: 'R_--8--R-5-R--7>', comp: 'x__---x_--x--x--', drums: 'k--k--k-k-----k-/----s-----g-s--g/h-hxh-hhh-hxh-o-' },
    C: { harmony: true, chords: 'Cmaj7 D6 Bm7 Em9 Am7 Bm7 Cmaj7 B7',
      lead: '>~e6d2<b4g2b2|a4f+2a2>d6e2|>f+3e1d2<b2a4f+4|g2a2b2>d2e6r2|>c2e2g4e4d2c2|b2>d2f+4d4<b2a2|g2b2>d2e2g3e1d2<b2|>~d+6f+2<b4r4',
      bass: 'R_-R5--78_--7-5-', turn: 'R__-8-7--5-35-R<', comp: 'x___--x___--x_--', drums: 'k---k-k-k---k--k/----c-------c--g/h-o-h-o-h-oxh-o-' } } },
  // Floodline Metro — Third Rail
  { bpm: 105, swing: .12, lead: 'mallet', comp: 'pad', bass: 'deep', form: 'ABC', sections: {
    A: { chords: 'Cm9 Cm9 Abmaj7 Bb6 Cm9 Ebmaj7 Fm9 G7',
      lead: 'g4r2e-2d3c1r2<b-2|c6r2g2b-2>d2c2|~b-4g4r4e-2c2|d3f1r2g2f6r2|g4r2e-2d3c1r2<b-2|g6r2b-2>d2f2e-2|>c4r2<g2a-3g1f2e-2|d8r2<b2>c2d2',
      bass: 'R___--R----58_7-', turn: 'R__--5-R---85--<', comp: 'x_______---x_---', drums: 'k------k--k----k/----s----g--s---/h--xh-hxh--xh-o-' },
    B: { voice: 'wire', chords: 'Cm7 Bb6 Abmaj7 G7 Cm9 Bb6 Fm7 G7',
      lead: 'c2d1e-1r2g2b-4g2e-2|f3d1r2<b-2>d6r2|c2d1e-1r2g2a-4g2e-2|d4<b2>d2~g4r4|>c3<b-1g2r2e-4c4|d3f1g2b-2>d4c4|a-2b-2>c4<g2a-2f4|~b6a-2g4r4',
      bass: 'R_-R-8-5R_----7-', turn: 'R---R--7-5-R--g<', comp: '--x---x_--x---x_', drums: 'k--k--k----k--k-/----s--g----s--g/h-hxh-xhx-hxh-hh' },
    C: { voice: 'reed', chords: 'Abmaj7 Bb9 Cm9 Eb6 Abmaj7 Fm9 Gsus4 G7',
      lead: '>~c6<g2r2e-2g2b-2|>d4c2<b-2f4g4|r2g2b-2>d2e-4d4|b-6g2r8|a-3g1e-2c2g4a-4|>c6<b-2a-2g2f2e-2|d2g2>c2d2f6r2|>~d4<b4g4r4',
      bass: 'R_____5-8___--5-', turn: 'R__-5--8--7-5--<', comp: '1---3-2---4---3-', drums: 'k-----k----k----/-------gs-----t-/x-h-h-xxh-h-x-o-' } } },
  // Skyline Heliport — Lift Vector
  { bpm: 146, swing: .02, lead: 'silk', comp: 'pluck', bass: 'pulse', form: 'ABAC', sections: {
    A: { chords: 'Amaj7 E6 F#m7 Dmaj7 Amaj7 C#m7 Dmaj7 E7',
      lead: '>~c+4<b2a2>e4c+2<b2|g+6b2>e4f+2e2|>c+3<b1a2>c+2~f+6e2|>d4<a4f+4r4|>c+4<b2a2>e4f+2g+2|>~b6g+2e6c+2|>d2c+2<a2f+2a3b1>c+2d2|>e6<b2g+4r4',
      bass: 'R-5-8-R--5-8R-5-', turn: 'R-R-8-R-5--85-3<', comp: '1-3-2-4-3-5-4-2-', drums: 'k---k---k---k---/----s-------s---/h-o-h-o-h-o-h-oh' },
    B: { voice: 'brass', chords: 'Bm7 C#m7 Dmaj7 E6 Bm7 C#m7 Dmaj7 E7',
      lead: 'r2b2f+4d2f+2a2b2|>c+4<g+4e4g+4|r2>d2<a4f+2a2>c+2d2|>e6f+2g+4e4|>f+3e1d2<b2f+4b4|>e3d1c+2<g+2e4a4|>d2<a2b2>c+2d2e2f+2a2|>g+4e2d2<b4r4',
      bass: 'R__-R--58__-5-3-', turn: 'R_-R--8-5-8--5-R', comp: 'x__---x-x__---x-', drums: 'k-----k-k-----k-/----s-------s--g/h-h-h-xhh-h-h-o-' },
    C: { voice: 'keys', chords: 'F#m7 Dmaj7 Amaj7 E6 F#m7 Dmaj7 Bm9 E7',
      lead: 'r2>c+1d1c+2<a2f+2r2a2b2|>d4c+2<a2f+6r2|r2>c+1d1c+2<a2>e2r2c+2<b2|g+4b2>e2~g+6r2|>a4g+2f+2e4c+4|>~d6f+2a4f+4|>d4c+2<b2a2g+2f+2a2|b8r2e2g+2b2',
      bass: 'R-8-R-8-5-8-R-8-', turn: 'R---5-8-7-5-3-5<', comp: 'x_____x___--x_--', drums: 'k---k---k-k-k---/----c--g----c-g-/--o---o---o---o-' } } },
  // Foundry Furnace — Drop Forge
  { bpm: 118, swing: .04, lead: 'grind', comp: 'stab', bass: 'iron', form: 'ABC', sections: {
    A: { chords: 'C#5 C#5 Dmaj7 C#5 C#5 E5 Dmaj7 G#7',
      lead: 'c+3r1g+2r1c+1d2c+4r2|<b2>c+2r4e2f+2g+2e2|~a4f+2d2a3g+1f+2e2|g+4c+4r4<b2>c+2|c+3r1g+2r1c+1d2c+4r2|e2g+2r4b4g+2e2|f+2d2a4f+2e2d4|c4d+4g+4r4',
      bass: 'R-R--R-pR_--R-5-', turn: 'R--Rp-R-8-R---g<', comp: 'x-----x-x-----x-', drums: 'k-k---k-k-----k-/----s-----T-s-g-/h-xhh-h-h-xhh-o-' },
    B: { voice: 'brass', chords: 'F#m7 E6 Dmaj7 C#m7 F#m7 E6 Dmaj7 G#7',
      lead: 'f+2a1b1>c+4<a4f+4|g+2b1>c+1e4<b4g+4|a2>c+1d1f+4d2c+2<a2f+2|~g+6e2c+4r4|a3g+1f+2a2>c+6r2|b3a1g+2b2>e6r2|>d4c+2<a2f+4a4|>~c4d+2c2<g+6r2',
      bass: 'R_--5-R-R_-R--5-', turn: 'R_--5-R-8--75--<', comp: '--x_--x_--x_--x_', drums: 'k---k---k-k-k---/----c-------c--g/h-h-h-o-h-h-h-o-' },
    C: { voice: 'wire', chords: 'C#5 D5 C#5 B5 C#5 D5 E5 G#7',
      lead: 'r2c+1c+1g+2c+2r4e2c+2|r2d1d1a2d2r4f+2d2|r2c+1c+1g+2c+2r2e2f+2g+2|~b4f+4d+4r4|g+1a1g+2e2c+2r4c+2g+2|a1b1a2f+2d2r4d2a2|b2g+2e2g+2b2>d+2e4|>d+4c2<g+2d+4r4',
      bass: 'R--R--5---R-8---', turn: 'R--R--5-8-R---5<', comp: 'x___------x--x--', drums: 'k--k--k---k-k---/------g-s-----tT/h---h-h-x-hxh-o-' } } },
  // Neon Bazaar — Paper Lanterns
  { bpm: 131, swing: .08, lead: 'pluck', comp: 'keys', bass: 'slap', form: 'ABCA', sections: {
    A: { chords: 'Am9 Dm9 E7 Am7 Fmaj7 Dm9 E7 E7',
      lead: 'e1f1e2c2<a2r2>c1d1e2a2|f3e1d2a2f4r2d2|e1f1e2d2<b2r2>d1e1f2g+2|a4e2c2<a6r2|c1d1e2f2a2>c2r1<a1g2f2|e1f1e2d2c2d4f2a2|~b3a1g+2f2e2d2<b2>d2|e6r2<b1>c1<b2g+2e2',
      bass: 'R__-5-R--8-R--5-', turn: 'R--5--8-R-3--5-<', comp: '--x-x-----x-x--x', drums: 'k--k--k-k--k--k-/----s--g--t-s---/h-xhh-ohh-xhh-o-' },
    B: { voice: 'reed', chords: 'Dm7 G9 Cmaj7 Am9 Dm7 Bm7b5 E7 Am9',
      lead: '~a4g2f2d3e1f2a2|b6a2g4d4|e2g2>c4<b3a1g2e2|a8r4e2a2|>d3c1<a2f2g4f4|d2f2a2b2>d6r2|>c1<b1a1g+1f2g+2b2g+2f2e2|~a8e4r4',
      bass: 'R-5--8-5R-5--8-5', turn: 'R-5--8-7R__-5--<', comp: '1-2-3-4-3-2-1--3', drums: 'k-----k---k-----/----c-----g-c--g/h--h--h-h--h--h-' },
    C: { voice: 'mallet', chords: 'Am7 Bbmaj7 Am7 Bbmaj7 Dm7 Cmaj7 Bm7b5 E7',
      lead: 'a1b1>c2r2<e2a1b1>c2r2<e2|b-1a1f2d4r2d2f2a2|a1b1>c2r2<e2>c2d1c1<b2a2|b-4a2f2d4r4|d1e1f1g1a4>d2<a1g1f2d2|e1f1g1a1b4>c2<g1f1e2c2|d2f2a2b2>d2c2<b2a2|g+4e4<b4r4',
      bass: 'R--5--R-8--5--R-', turn: 'R--5--R-8-7-5-3<', comp: 'x___--x--x_---x-', drums: 'k---k---k---k--k/--t-s-----T-s--g/h-o-h-xxh-o-h-xx' } } },
  // Freight Express — Last Train West
  { bpm: 158, swing: .03, lead: 'brass', comp: 'clav', bass: 'pulse', form: 'ABAC', sections: {
    A: { chords: 'Em7 D6 A9 G6 Em7 D6 Cmaj7 B7',
      lead: 'e2r1g1a3b1r2>d2<b2a2|f+2r1a1b3>d1r2<a2g2f+2|e2r1a1>c+3e1d2c+2<b2a2|b6g2d4r4|e2r1g1a3b1r2>d2e2f+2|>~a4f+4d4<a2b2|>c2<g2a2b2>c4e4|>d+3<b1a2f+2b6r2',
      bass: 'R-RR-5-R8-RR-5-R', turn: 'R-RR-5-R8-7-5-R<', comp: '--x---x---x---x-', drums: 'k-----k-k-k---k-/----s--g-g--s-g-/h-xhh-hxh-xhh-oh' },
    B: { voice: 'wire', chords: 'Cmaj7 G6 Am7 Em7 Cmaj7 G6 D6 B7',
      lead: '>~e6d2c2<b2a2g2|b4>d2<b2g6r2|>c6<b2a2g2e2g2|b4g2e2b6r2|>e4r2g2e4d2c2|>d4r2f+2d4<b2g2|a2>d2f+2<a2>~a4f+4|>d+6<b2f+4r4',
      bass: 'R__-5--R8-5-R-5-', turn: 'R-5-8--75-R---g<', comp: 'x___--x-x___--x-', drums: 'k---k---k---k---/----s-------s--g/h-h-h-o-h-h-h-o-' },
    C: { voice: 'organ', chords: 'Em9 Em9 A9 A9 Cmaj7 D6 Em9 B7',
      lead: 'r2e1e1g2a2b2r2a2e2|r2e1e1b2>d2e2r2d2<b2|>c+4<a2e2g2a1g1e2c+2|e6r2a2g2e2c+2|d2e1g1b2>c2e4d4|f+2a1b1>d2e2f+4d4|g2a1b1>e2f+2g4e4|>f+2d+2<b2a2f+4r4',
      bass: 'R-R-8-RR5-R-8-RR', turn: 'R-5-8-RR7-5-3-5<', comp: '1-2-3--4-3--2-3-', drums: 'k-k-----k--k--k-/------g-s----g-t/h--hh-xxh--hh-xh' } } },
  // Bio-Lab Vault — Under Glass
  { bpm: 138, swing: .05, lead: 'mallet', comp: 'keys', bass: 'deep', form: 'ABCB', sections: {
    A: { chords: 'F#m9 Dmaj7 C#m7 Bm9 F#m9 Amaj7 Gmaj7 C#7',
      lead: 'r1f+2a1r2>c+2e4c+4|a6r2e2f+2a4|r1e2g+1r2b2>c+4<g+4|~f+6d2r4c+2d2|r1f+2a1r2>c+2e2f+2e4|>c+6r2<b2a2g+2e2|d1e1f+2a4g2f+2d2<b2|~c+8r2c+2e+2g+2',
      bass: 'R___---8--R---5-', turn: 'R__---5----R3-5<', comp: '1_--3--2--4--3--', drums: 'k------k--k----k/------g-s------g/h-xxh-xhx-hxh-o-' },
    B: { voice: 'silk', chords: 'Bm9 C#m7 Dmaj7 E6 Bm9 C#m7 Dmaj7 C#7',
      lead: '>d4c+2<b2a3f+1r2d2|e2g+2b2>c+2~e4c+4|>d4<a4f+6a2|g+4b2>e2<b6r2|>d4c+2<b2a3f+1r2a2|b2>c+2e2f+2~g+4e4|>f+3e1d2<a2>c+4d4|>c+6<g+2e+4r4',
      bass: 'R-8--R-57-R---8-', turn: 'R--R8--75-3--5-<', comp: 'x___--x_-x__--x-', drums: 'k---k--kk---k---/----c-------c--g/x-o-h-ohx-o-h-oh' },
    C: { voice: 'pluck', chords: 'F#m7 Gmaj7 F#m7 E6 Dmaj7 F#m7 Gmaj7 C#7',
      lead: 'f+1a1>c+2r4<a1>c+1e2r4|g1b1>d2r4<b1>d1f+2r4|f+1a1>c+2r2<a2>c+2e2c+4|b2g+2e2b2g+6r2|~a4f+2d2e3f+1a2>c+2|e4f+2a2>c+3<a1g+2f+2|d2g2a2b2>d2<b2a2g2|g+4e+2c+2<g+4r4',
      bass: 'R--R----R--8----', turn: 'R--R--5-R--8--3<', comp: '--x---x-----x---', drums: 'k--k----k-----k-/----s--g----s---/h-h-x-h-h-h-x-o-' } } },
  // Syndicate Penthouse — Borrowed Time
  { bpm: 132, swing: .06, lead: 'keys', comp: 'pad', bass: 'slap', form: 'ABCA', sections: {
    A: { chords: 'Bm9 Gmaj7 Dmaj7 A6 Bm9 Gmaj7 Em9 F#7',
      lead: 'f+2b1>c+1d3c+1<b2r2a2f+2|g6b2>d3<b1a2g2|f+2a1b1>c+3<b1a2r2g2f+2|e6a2>c+4r4|f+2b1>c+1d3c+1<b2r2>d2f+2|>~g6f+2d2<b2a2g2|e3f+1g2b2>d2c+2<b2g2|a+4>c+4<f+4r4',
      bass: 'R_--5--8R-7--5-R', turn: 'R--8--R-3--57--<', comp: 'x___--x___---x_-', drums: 'k---k---k---k---/----c-----g-c--g/x-ohh-ohx-ohh-ox' },
    B: { voice: 'reed', chords: 'Gmaj7 A9 F#m7 Bm9 Em9 C#m7b5 F#sus4 F#7',
      lead: 'b6a2g2a2b2>d2|>~e4c+2<b2a4r4|a6g2f+2a2>c+2e2|>d4<b2f+2b4r4|g3a1b2>d2e4d4|>c+3<b1g2e2>c+4<b4|a4b2>c+2e4<b4|a+6f+2r4f+2a+2',
      bass: 'R___5-R-8_--5-R-', turn: 'R__--3-58__-7-5<', comp: '1-2-3--4-3--2-3-', drums: 'k-----k---k-----/----s----g--s---/h-hxh-h-h-hxh-o-' },
    C: { voice: 'brass', chords: 'Bm7 A6 Gmaj7 F#7 Bm7 Dmaj7 Em9 F#7',
      lead: '>~f+4r2d2<b2>c+2d4|>e4r2c+2<a2b2>c+4|>d4r2<b2g2a2b4|>c+6<a+2f+6r2|>d2c+1<b1f+4>d2c+1<b1>f+4|>e2d1c+1<a4>e2d1c+1f+4|>g4f+2e2d2<b2g2e2|f+4a+4>c+4r4',
      bass: 'R-R-8-R---5-R-8-', turn: 'R-5--R-87-5-3--<', comp: '--x---x-x__---x-', drums: 'k--k--k-k-----k-/----s-------s-gg/h-h-h-o-h-h-h-o-' } } },
];

export const bossSongs = [
  // Dock King — Chain of Command
  { bpm: 122, swing: .15, lead: 'brass', comp: 'stab', bass: 'slap', form: 'ABC', sections: {
    A: { chords: 'Ebm7 Ebm7 Gb6 Ab9 Ebm7 Db6 Bmaj7 Bb7',
      lead: 'e-2r1e-1g-2a-2b-3r1e-2g-2|a-2b-1a-1g-2e-2r4d-2e-2|~b-4g-2d-2b-1a-1g-2d-4|c3e-1r2g-2a-4r4|e-2r1e-1g-2a-2b-3r1>d-2e-2|>~f4d-2<b-2a-2f2d-4|<b2>d+2f+2g+2b2a+2f+2d+2|d4f2a-2b-4r4',
      bass: 'R--R-5-7R--g8-5-', turn: 'R-R--5-R--7-5--<', comp: 'x--x--x---x--x--', drums: 'k--k--k---k-k--k/----s--g--g-s---/h-xhx-o-h-hxh-o-' },
    B: { voice: 'clav', chords: 'Abm7 Db9 Gbmaj7 Ebm9 Abm7 Db9 Bmaj7 Bb7',
      lead: 'r2a-1b1>e-2<b2r2a-2g-2e-2|f3a-1r2b2>d-4r4|r2g-1a-1b-2g-2r2f2e-2d-2|e-2r1e-1g-2a-2b-6r2|>e-3d-1<b2a-2g-4e-4|f2a-1b1>d-2e-2f4d-4|>d+4<b2a+2f+2d+2<b4|d2f2a-2b-2>d4r4',
      bass: 'R_-R3-5--8-R-5-7', turn: 'R_-R3-5-8-7--5g<', comp: '--x--x--x--x--x-', drums: 'k---k--kk---k-k-/----c----g--c--g/x-o-h-ohx-o-h-oh' },
    C: { voice: 'grind', chords: 'Eb5 E5 Eb5 Bb7 Eb5 Gb5 Ab5 Bb7',
      lead: 'e-1e-1r2b-2r2e-4r4|e1e1r2b2r2e4f+2e2|e-1e-1r2b-2r2e-4r4|d4f2d2<b-4r4|e-2r1e-1b-3a-1g-4e-4|g-2r1g-1>d-3<b-1a-4g-4|a-3b-1>e-2d-2<b-2a-2g-2e-2|~f6d2<b-4r4',
      bass: 'R-R---R-R-R---R-', turn: 'R-R---R-8-5--pR-', comp: 'x___----x___----', drums: 'k-k---k-k-k---k-/------T-s----tt-/h---h-xxh---h-xx' } } },
  // Iron Warden — Lockstep
  { bpm: 136, swing: .01, lead: 'grind', comp: 'organ', bass: 'iron', form: 'ABCA', sections: {
    A: { chords: 'F#5 F#5 G5 F#5 A5 G5 F#5 C#7',
      lead: 'f+2f+1r1>c+2r2<f+2f+1r1d2c+2|f+4r2c+2e1f+1r2a2g+2|g2g1r1>d2r2<g2g1r1e2d2|f+6c+2r2c+2e2f+2|~a3g+1a2>c+2<e2a2g+2e2|g3f+1g2b2d2g2f+2d2|f+2c+2f+2a2>c+3<a1g+2f+2|e+2g+2b2g+2c+6r2',
      bass: 'R-RR--5-R-RR--5-', turn: 'R-R---R-8--Rp-R-', comp: 'x-----x-x-----x-', drums: 'k-k---k-k-k---k-/----s-----t-s--T/h-x-h-xxh-x-h-ox' },
    B: { voice: 'wire', chords: 'Dmaj7 E6 F#m7 C#m7 Dmaj7 E6 Gmaj7 C#7',
      lead: '>~d6c+2<a2f+2a2b2|>e4<b4g+2a2b4|>c+3<b1a2>c+2f+6e2|g+4b4>c+6r2|>d2<a2f+2a2>d2e2f+4|>e2<b2g+2b2>e2f+2g+4|>g4d2<b2g4f+4|~e+6g+2>c+4r4',
      bass: 'R_-R5-R--8-R5-R-', turn: 'R-5--8-R5-3---5<', comp: '1-3-2-4-1-3-4-2-', drums: 'k---k---k-k-k---/----s--g----s---/h-o-h-o-h-o-h-o-' },
    C: { voice: 'mallet', chords: 'F#m9 Gmaj7 F#m9 Em9 F#m9 Bm7 Gmaj7 C#7',
      lead: 'f+1g+1a2r2>c+2r4<f+4|g1a1b2r2>d2r4<g4|f+1g+1a2r2>c+2r2<b2a2g+2|e2f+1g1r2b2e6r2|a1b1>c+2<a1b1>c+2<f+2r2a2g+2|b1>c+1d2<b1>c+1d2<f+2r2d2f+2|g2b2>d4<g2b2>f+4|>e+4c+4<g+4r4',
      bass: 'R___--R--R--5---', turn: 'R___--R---8-5--<', comp: 'x_______------x-', drums: 'k-----k--k------/------g-s----g-t/h-hxx-hxh-hxx-ox' } } },
  // Queen Vex — Velvet Switchblade
  { bpm: 143, swing: .07, lead: 'silk', comp: 'keys', bass: 'rubber', form: 'ABAC', sections: {
    A: { chords: 'Gm9 Ebmaj7 F9 D7 Gm9 Bbmaj7 Cm9 D7',
      lead: '>d3c1<b-2g2r3a1b-2>d2|>~g6f2e-4d2<b-2|>c3<a1f2c2r3g1a2>c2|>~d4c2<a2f+4r4|>d3c1<b-2g2r3a1b-2>d2|>f4r2d2<a2b-2>c2d2|>e-3d1c2<g2b-2g2e-2d2|f+4a2>c2d6r2',
      bass: 'R--8--5--7-R--8-', turn: 'R-3-5--8-7-5-R-<', comp: '--x_--x--x_--x--', drums: 'k---k---k---k---/----c----g--c--g/h-o-x-oxh-o-x-oh' },
    B: { voice: 'pluck', chords: 'Cm7 F9 Dm7 Gm9 Cm7 Am7b5 Dsus4 D7',
      lead: 'g1b-1>c2r1<g1>e-2d3c1<g2e-2|f1a1>c2r1<f1>d2c3<a1g2f2|d1f1a2r1d1>c2<a3g1f2d2|g4a2b-2>d6r2|>e-2c1<b-1g2>c2e-4d4|>c2<a1g1e-2a2>c4<a4|d2g2a2>c2d2<a2g2d2|f+4a4>~c4r4',
      bass: 'R-5--8-R-5-3-5-R', turn: 'R--R5-8-7-5-3--<', comp: '1--3--2--4--3--2', drums: 'k--k--k---k----k/----s--g----s-g-/h-hxh-xhh-hxh-o-' },
    C: { voice: 'reed', chords: 'Ebmaj7 F9 Gm9 Bbmaj7 Ebmaj7 Dm7 Cm7 D7',
      lead: '~g6b-2>d2e-2f4|a6>c2e-2f2g4|>~a4g4d4<b-4|>f6d2<a4r4|g2b-2>d4r2e-2d2<b-2|f2a2>c4r2d2c2<a2|e-2g2b-4r2>c2<b-2g2|f+2g2a2>c2d4r4',
      bass: 'R__--5-R8__---5-', turn: 'R__--5-R-3-57--<', comp: 'x_____x___--x_--', drums: 'k---k-k-k---k---/----c-------c--g/--o---o---o-h-o-' } } },
  // Slag Titan — Critical Mass
  { bpm: 102, swing: .06, lead: 'stab', comp: 'grind', bass: 'deep', form: 'ABC', sections: {
    A: { chords: 'C5 Db5 C5 Bb5 C5 Eb5 Db5 G7',
      lead: 'c3r1c2r1c1g3f1e-2c2|d-4r2a-2f2d-2r2d-2|c3r1c2r1c1g3f1e-2c2|<b-4>d2f2b-4r4|c2c1c1r2g2>c2<b-2g2e-2|e-2e-1e-1r2b-2>e-2d-2<b-2g-2|f4a-2f2d-3c1d-2f2|~g6d2<b4r4',
      bass: 'R__-R--R5---R-R-', turn: 'R_R---5-R--58--<', comp: 'x---x-----x-x---', drums: 'k---k--k--k-k-k-/--T-----s--g--t-/h-xxh--xh-xxh-o-' },
    B: { voice: 'reed', chords: 'Abmaj7 Bb6 Cm9 Gm7 Abmaj7 Fm7 Dbmaj7 G7',
      lead: 'e-4c2e-2~a-4g2e-2|d4f2g2b-6r2|>c3<b-1g2c2e-2g2b-2>c2|>~d6<b-2g4r4|a-2g1f1e-2c2g4a-4|f2e-1d1c2<a-2>e-4f4|d-2f2a-2>c2~d-4c4|b4g4d4r4',
      bass: 'R_-R-8-5R_-R5-8-', turn: 'R--R5-8--7-53-5<', comp: '--x---x---x---x-', drums: 'k--k--k-k----k--/----s----g--s--g/h-h-h-hxh-h-h-o-' },
    C: { voice: 'wire', chords: 'Cm7 Fm7 Cm7 G7 Abmaj7 Fm7 Dbmaj7 G7',
      lead: 'r2g1f1e-2c2r2c1d1e-2g2|a-3g1f2c2r2c1e-1f2a-2|g3f1e-2c2r2g1b-1>c2<g2|b4d4g4r4|>~c4<a-2g2e-3f1g2a-2|>c4<a-2f2c3e-1f2g2|a-1b-1>c2<a-1b-1>c2<f4d-4|d2f2g2b2>d4r4',
      bass: 'R---R-R----5R-8-', turn: 'R-5-R--R--8-5--<', comp: '1--3--2-----3--2', drums: 'k---k-k----k--k-/-------Ts----g-g/h-xhh-xhh-xhh-oh' } } },
  // Kage Viper — Serpent Dance
  { bpm: 152, swing: .05, lead: 'pluck', comp: 'stab', bass: 'pulse', form: 'ABAC', sections: {
    A: { chords: 'Dm7 Ebmaj7 Dm7 A7 Bbmaj7 Gm9 Ebmaj7 A7',
      lead: 'd1e-1d1<a1>d2f2r2a1b-1a2f2|g1a-1g1e-1b-2g2e-4r2f2|d1e-1d1<a1>d2f2r2a1b-1>c2d2|>c+3<b-1a2g2e6r2|f1g1a1b-1>d2<b-2r2f1g1a2f2|g1a1b-1>c1d2<b-2r2g1a1b-2g2|g2b-2>e-2d2<b-3g1f2e-2|e2f1e1c+2<a2>a4r4',
      bass: 'R-R--5-R8-R--5-R', turn: 'R--R5-8-R-5-p-R<', comp: 'x--x--x---x-x---', drums: 'k--k--k-k--k--k-/----s-----g-s---/h--hx-h-h--hx-oh' },
    B: { voice: 'silk', chords: 'Gm7 Dm7 Edim7 A7 Gm7 Bbmaj7 Edim7 A7',
      lead: '~b-6a2g2f2d2f2|a4f4d4r4|e2g2b-2>c+2~e6c+2|a4g2e2c+6r2|>d4<b-2g2a3b-1>d2f2|>~f6d2<b-4f4|g2e2g2b-2>c+2e2g4|>e4c+4<a4r4',
      bass: 'R_-R--5-8_--5-3-', turn: 'R--R-5-8-7-5--3<', comp: '1-2-3-4-3-2-4-3-', drums: 'k---k---k---k---/----c--g----c--g/h-o-h-o-h-o-h-o-' },
    C: { voice: 'clav', chords: 'Dm7 Dm7 Ebmaj7 Ebmaj7 Dm7 Bbmaj7 A7 A7',
      lead: 'r1d1f1a1r2d2r1d1f1a1r2>c2|>d2r2<a1b-1a2f2e2d4|r1e-1g1b-1r2e-2r1e-1g1b-1r2>d2|>e-2r2<b-1>c1<b-2g2f2e-4|a1b-1a2f1g1f2d4a4|b-1>c1<b-2a1b-1a2f4>d4|>c+1d1e1d1c+1<b-1a1g1e2g2a4|>~c+6<a2e4r4',
      bass: 'R------5R------5', turn: 'R-R---5---R-8--<', comp: '--x---x---x---x-', drums: 'k------kk-----k-/------g-s-----tT/h-xhx-hxh-xhx-oh' } } },
  // Rail Crusher — Runaway Engine
  { bpm: 166, swing: .01, lead: 'wire', comp: 'organ', bass: 'iron', form: 'ABCA', sections: {
    A: { chords: 'B5 B5 A5 E5 G5 A5 B5 F#7',
      lead: '<b2b1b1>f+2<b2>a2<b2>f+2<b2|b3a1f+2d2e2f+2r2<b2|<a2a1a1>e2<a2>g2<a2>e2<a2|~g+4b2g+2e4r2d2|g2d1e1g2b2>d4<b4|a2e1f+1a2>c+2e4c+4|>d3c+1<b2a2f+4d4|c+2f+2a+2>c+2<f+4r4',
      bass: 'R-RRR-5-R-RRR-5-', turn: 'R-RRR-5-8-R-p-R<', comp: 'x---x-----x-x---', drums: 'k-k-k---k-k-k---/----s-------s-g-/h-hxh-hxh-hxh-oh' },
    B: { voice: 'brass', chords: 'Em7 Gmaj7 A6 Bm7 Em7 Gmaj7 Cmaj7 F#7',
      lead: 'b2r1b1g2e2b2>d2e4|>d4<b4g6r2|>c+2r1c+1<a2e2a2>c+2e4|>f+4d4<b6r2|>~e6d2<b4g4|>d6<b2g4d4|e2g2b2>c2e4d2c2|a+6>c+2<f+4r4',
      bass: 'R-5-R-8-R-5-R-8-', turn: 'R-5-R-8-7-5-3-5<', comp: '--x---x---x---x-', drums: 'k---k---k---k---/----c-------c--g/h-o-h-o-h-o-h-o-' },
    C: { voice: 'grind', chords: 'Bm7 D6 Gmaj7 F#7 Bm7 A6 Gmaj7 F#7',
      lead: 'f+1g1f+2r2d2<b4>f+4|a1b1a2r2f+2d4a4|b1>c+1<b2r2g2d2g2b4|~a+6f+2c+4r4|f+2b2>d2<f+2b2>d2f+4|e2a2>c+2<e2a2>c+2e4|d2g2b2d2g2b2>d4|>c+2<a+2f+2e2c+4r4',
      bass: 'R__---5-8---5---', turn: 'R__---5-8--75--<', comp: 'x___--x-----x---', drums: 'k-----k----k----/------g-s-----tT/h-xxh-xhh-xxh-xh' } } },
  // Dr. Volt — Short Circuit
  { bpm: 140, swing: .1, lead: 'clav', comp: 'mallet', bass: 'rubber', form: 'ABCB', sections: {
    A: { chords: 'C#m9 Amaj7 Dmaj7 G#7 C#m9 E6 F#m7 G#7',
      lead: 'r1c+1e2r1g+1b2>c+1<b1g+2e2c+2|r1<a1>c+2r1e1g+2a2>e2c+4|d1f+1a2r1d1a2>d1c+1<a2f+2d2|d+2r1g+1b2>c2<g+4r4|r1c+1e2r1g+1b2>c+1<b1g+2>c+2e2|>~g+4e2<b2g+2b2>e4|>f+3e1c+2<a2f+3g+1a2f+2|g+4c2d+2g+6r2',
      bass: 'R--8-R-7-5-R--3-', turn: 'R-gR--5--8-5-R-<', comp: '1--3-2--4--2-3--', drums: 'k--k-k----k---k-/----s--g-g--s---/h-xxh-xhh-xxh-o-' },
    B: { voice: 'reed', chords: 'Amaj7 B9 G#m7 C#m9 Dmaj7 Amaj7 F#m7 G#7',
      lead: 'a2>c+2e2r2~g+6e2|>f+3e1d+2<b2a6r2|g+2b2>d+2r2~f+6d+2|>e3d+1c+2<g+2e6r2|d2f+2a3>c+1d4f+4|>c+2<b2a3g+1e4>c+4|a2>c+2e4f+2e2c+2<a2|>~c6d+2<g+4r4',
      bass: 'R-5--R-8-R-75-R-', turn: 'R-5--R-87-5-3--<', comp: 'x__---x_--x--x_-', drums: 'k---k---k--kk---/----c-------c--g/h-ohx-o-h-ohx-o-' },
    C: { voice: 'wire', chords: 'C#5 D5 C#5 G#7 A5 B5 D5 G#7',
      lead: 'c+1g+1r1c+1g+1r1c+1g+1r2b2g+2e2|d1a1r1d1a1r1d1a1r2>c+2<a2f+2|c+1g+1r1c+1g+1r1c+1g+1r2>e2c+2<g+2|c2d+2g+4>d+4r4|e1a1>c+2<e1a1>c+2<a2e2c+4|f+1b1>d+2<f+1b1>d+2<b2f+2d+4|a2f+2d2a2>d4<a4|g+3d+1c2d+2g+4r4',
      bass: 'R--R--R---R-5---', turn: 'R--R--R-R--85--<', comp: 'x-----x-------x-', drums: 'k--k--k---k-k---/-------ts-----g-/h--h--h-h--h--o-' } } },
  // Lord Kronos — Midnight Reckoning
  { bpm: 148, swing: .025, lead: 'brass', comp: 'organ', bass: 'iron', form: 'ABCA', sections: {
    A: { chords: 'Dm7 Dm7 Ebmaj7 A7 Dm7 Fmaj7 Gm9 A7',
      lead: 'd4~a3g1f2e2d2c+2|d2f2a2>d2c4<a4|b-3a1g2e-2>d2<b-2g2e-2|e4c+4<a4r4|d4~a3g1f2g2a2>c2|>f4e2c2<a3g1f2e2|d2g2b-2>d2~g4f2d2|>e6c+2<a4r4',
      bass: 'R-R--5-R8-R--5-R', turn: 'R-8-5-R-8-7-5-R<', comp: 'x__---x-x-----x-', drums: 'k-----k-k-k---k-/----s--g----s---/h-xhh-o-h-xhh-o-' },
    B: { voice: 'silk', chords: 'Bbmaj7 C9 Am7 Dm9 Gm9 Bbmaj7 Edim7 A7',
      lead: '>d4c2<b-2f4a2b-2|>~e6d2c4<g4|a3b1>c2e2g2e2c2<a2|>~f6e2d4r4|b-3a1g2a2b-2>d2g4|>f3e1d2c2<b-2a2f4|g2b-2>c+2e2g4e4|>c+4<a4e4r4',
      bass: 'R_-R-5-8R_-R-5-8', turn: 'R__-5-8--7-53-5<', comp: '1-3-2-4-3-5-4-2-', drums: 'k---k---k--kk---/----c-------c--g/h-o-h-o-h-o-h-oh' },
    C: { voice: 'grind', chords: 'D5 Eb5 D5 A7 Bbmaj7 Gm7 Ebmaj7 A7',
      lead: 'd1d1r2<a2>d2r2f1e1d2<a2|e-1e-1r2<b-2>e-2r2g1f1e-2<b-2|d1d1r2<a2>d2r2a1g1f2d2|e2f1e1c+2<a2>e4r4|~f4b-4>d2c2<b-2f2|g4d4b-2a2g2d2|e-2g2b-2>d2e-4d2<b-2|a2g2e2c+2<a4r4',
      bass: 'R-RR--R-R-RR--R-', turn: 'R-RR--R-8--R5--<', comp: 'x-------x-----x-', drums: 'k-kk--k-k-kk--k-/------g-s-----tT/h-h-h-xxh-h-h-xx' } } },
];
