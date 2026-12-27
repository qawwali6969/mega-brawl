export const TELL_FLASH = 8;

// The renderer sees the countdown *after* the damage or release tick.
export function contactAge({ mode, kind, timer, boss, phase }) {
  switch (mode) {
    case 'strike':
      if (kind === 'brawler') return (timer >= 12 ? 19 : 7) - timer;
      return 12 - timer;
    case 'lash': return 7 - timer; // Kick after the chain connects.
    case 'slash': return 13 - timer;
    case 'throw':
      if (!boss) return 15 - timer;
      return (phase === 2 && timer <= 13 ? 10 : 19) - timer;
    case 'lob': return 35 - timer;
    case 'slam': return 18 - timer;
  }
}

// Accent the shared poses without replacing a boss's signature attack.
export function accentFrame(enemy, frames) {
  const { mode, timer, pattern, kind, pose, boss } = enemy;
  switch (mode) {
    case 'wind':
      if (timer <= TELL_FLASH) return pattern === 'leap' && frames.crouch ? 'crouch' : 'coil';
      break;
    case 'strike':
    case 'lash':
    case 'slash':
    case 'lob':
    case 'throw': {
      const age = contactAge(enemy);
      if (mode === 'lash' && pose === 'follow') return;
      if (boss) {
        if (enemy.stage === 6 && age >= 3 && age < 6) return 'drive';
        if (pose === 'follow') return 'brake';
        return;
      }
      if (mode === 'strike' && (kind === 'skater' || (kind === 'brawler' && timer >= 12))) return;
      if (age >= 0 && age < 4) return 'drive';
      if (age >= 6 && (mode === 'strike' || age < 10)) return 'brake';
      break;
    }
    case 'rush':
    case 'dash':
      if (mode === 'dash' && timer <= 4) break;
      if (timer <= 21 && timer % 10 < 5) return 'drive';
      break;
    case 'lunge':
      if (timer <= 4) return 'brake';
      if (timer <= 14 && timer >= 9) return 'drive';
      break;
    case 'spin':
      if (pose === 'follow') return 'brake';
      if (!boss && timer % 8 < 4) return 'drive';
      break;
    case 'skate':
      if (timer <= 30 && timer > 26) return 'brake';
      if (timer > 38 && timer <= 58 && timer % 10 < 5) return 'drive';
      break;
    case 'leap':
      if (!boss && pose === 'dive' && enemy.vz > -3) return 'drive';
      break;
    case 'retreat':
      if (kind === 'dasher' && pose === 'cross') return 'brake';
      // Landing zeroes vz before the leap chooses its final pose.
      if (kind === 'jumper' && pose === 'air') return 'brake';
      break;
    case 'recover':
      if (pattern !== 'guard' && timer <= 8) return 'brake';
      break;
  }
}
