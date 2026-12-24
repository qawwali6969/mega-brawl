// node assets/scenery_src/bake.mjs — records the source drawings as rectangle lists for gen_scenery.py.
import { layers } from './dawn.mjs';

process.stdout.write(JSON.stringify(layers));
