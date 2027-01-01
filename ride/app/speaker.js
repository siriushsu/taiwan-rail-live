// iPhone 的喇叭要自己用，還是跟別的聲音一起放。月台、列車視角、開列車共用，一般的 script 或 module 都能載。
// 自己用（playback）：切到靜音也有車聲，但會停掉正在聽的音樂。一起放（ambient）：誰都不停，照靜音鍵。
// 所以有別的聲音在放才一起放：App 開頁時會說（RAIL_OTHERS）；App 自己的配樂在放（music）；都沒說的，看我們的聲音有沒有被搶走。
// 開列車放在框裡，App 只說得到、叫得到最外層那一頁。
globalThis.RailSpeaker ??= (() => {
  const session = globalThis.navigator?.audioSession, KEY = 'trainmap-sound-mix', KEEP = 30 * 60e3, NEWER = 'trainmap-sound-others';
  const outer = (() => { try { return globalThis.top !== globalThis.self && globalThis.top?.location.origin ? globalThis.top : null; } catch { return null; } })();
  const app = globalThis.RAIL_OTHERS ?? outer?.RAIL_OTHERS;
  // App 開頁時說的那一句，換頁還是舊的；中途變過就以變過的為準。記在這個分頁，App 每次打開都是新的
  const newer = () => { try { const v = sessionStorage.getItem(NEWER); return v === null ? app : v === '1'; } catch { return app; } };
  const note = (on) => { if (app !== undefined) try { sessionStorage.setItem(NEWER, on ? '1' : '0'); } catch { /* 記不住就照開頁時說的 */ } };
  const read = () => { try { const at = Date.now() - localStorage.getItem(KEY); return at >= 0 && at < KEEP; } catch { return false; } };
  const why = new Set(), users = new Set();
  if (app === undefined ? session && read() : newer()) why.add('others');
  const mix = (name, on) => { if (why.has(name) === !!on) return; if (on) why.add(name); else why.delete(name); apply(); };
  const me = {
    get mixed() { return why.size > 0; },
    /** who 要出聲或不出聲了。都沒有人出聲就還給系統 */
    use(who, on) { if (on) users.add(who); else users.delete(who); apply(); },
    /** 有別的聲音在放：others 別的 App，music 軌島 App 的配樂 */
    share(name, on) { if (name === 'others') note(on); mix(name, on); },
    /** 要叫醒 ctx 之前先說一聲：被搶走的就改成一起放，不搶回來。叫得醒才算，記半小時，換一頁也不必再搶一次；
     *  叫不醒的是在講電話，講完照舊 */
    yield(ctx) {
      if (ctx?.state !== 'interrupted' || why.has('others')) return;
      mix('others', true);
      setTimeout(() => {
        if (ctx.state !== 'running') return mix('others', false);
        note(true);
        try { localStorage.setItem(KEY, Date.now()); } catch { /* 記不住就下一頁再讓一次 */ }
      }, 1500);
    },
  };
  function apply() {
    // 在網頁上自己按了放音樂，就是要聽這一首
    const type = !users.size ? 'auto' : why.size && !users.has('music') ? 'ambient' : 'playback';
    try { if (session && session.type !== type) session.type = type; } catch { /* 舊的 iOS 沒有 */ }
  }
  if (outer && (outer.RailSpeaker?.framed ?? true)) { me.framed = true; outer.RailSpeaker = me; }
  return me;
})();
