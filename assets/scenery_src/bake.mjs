// node assets/scenery_src/bake.mjs — records the source drawings as rectangle lists for gen_scenery.py.
import { landmarks, recordLabels } from './landmarks.mjs';
import { layers } from './dawn.mjs';

const FRAMES = 16, STEP = 16;
const pieces = landmarks.flatMap((pair, stage) => pair.map((piece, index) => {
  const frames = [], labels = [];
  for (let i = 0; i < FRAMES; i++) {
    const rects = [], found = [];
    recordLabels(found);
    piece.draw((x, y, w, h, c) => rects.push([x, y, w, h, c]), null, i * STEP);
    frames.push(rects);
    labels.push(found);
  }
  return { name: `landmark_${stage}_${index}`, width: piece.width, frames, labels };
}));
process.stdout.write(JSON.stringify({ step: STEP, pieces, layers }));
