// 網站列車實際走的台鐵路網（方向股道＋已查證補線），給地景鐵軌修正檔的產生器與檢查共用。
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { withDirectionalTracks } from '../rail-3d/physical/directional-tracks.js';
import { withVerifiedSidings } from '../rail-3d/physical/verified-sidings.js';

let list;
export const traWays = () => list ??= withVerifiedSidings(withDirectionalTracks(JSON.parse(readFileSync(new URL('../rail-3d/physical/network.json', import.meta.url), 'utf8')))).ways.filter(w => w.system === 'tra_sched');
export const networkDigest = () => createHash('sha256').update(JSON.stringify(traWays().map(w => [String(w.id), w.coordinates]).sort((a, b) => a[0] < b[0] ? -1 : 1))).digest('hex').slice(0, 16);
