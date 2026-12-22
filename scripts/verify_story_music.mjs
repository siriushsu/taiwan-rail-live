// 朗讀中的手動換曲、續播、試聽和裝置音量。檢查 play 當下，避免一秒後的補壓掩蓋突增。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const startTrack = read('index.html').match(/^function musicStartTrack\([\s\S]*?^\}/m)[0];
const stories = read('rail-stories.js') + '\n' + read('rail-stories-ui.js');
for (const [kind, level] of [['故事', .2], ['試聽', .2], ['朗讀靜音', .8], ['僅字幕', .8], ['裝置音量', null]]) {
  for (const fade of [0, 1200]) test(kind + (fade ? '中開啟音樂' : '中切換曲目'), async () => {
    const played = [], fades = [];
    const audio = {
      paused: true, volume: .8,
      async play() { this.paused = false; played.push(this.volume); },
      pause() { this.paused = true; }
    };
    const env = vm.createContext({
      clearInterval, state: { music: { enabled: true, vol: .8, audio } },
      musicRamp: vol => fades.push(vol),
      document: {body: {classList: {contains: c => c === 'music-volume-unavailable' && kind === '裝置音量'}}}
    });
    env.window = env;
    vm.runInContext(stories, env);
    vm.runInContext(startTrack, env);
    const s = env.RailStoriesUI._s;
    s.vol = kind === '朗讀靜音' ? 0 : .6;
    s.play = {voice: kind !== '僅字幕' && kind !== '試聽'};
    s.audio = {paused: !s.play.voice};
    if (kind === '試聽') s.prev = {paused: false};
    env.musicStartTrack(fade);
    await Promise.resolve();
    assert.deepEqual(played, level == null ? [] : [fade ? 0 : level]);
    assert.deepEqual(fades, fade && level != null ? [level] : []);
    assert.equal(env.state.music.vol, .8);
    assert.equal(audio.paused, level == null);
    if (level == null) assert.ok(s.duck.paused);
  });
}
