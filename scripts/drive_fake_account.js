// 試玩站用的假登入（scripts/drive_preview.mjs 的 ACCOUNT=1）。不連 Firebase，按下去就進去了。
(() => {
  const KEY = 'fake.account', PEOPLE = {
    google: { uid: 'pass', displayName: '試玩帳號（有通行證）', email: 'pass@example.com' },
    apple: { uid: 'none', displayName: '試玩帳號（沒有通行證）', email: 'none@example.com' },
  };
  let hear;
  const become = (name) => { if (name) localStorage.setItem(KEY, name); else localStorage.removeItem(KEY); hear(PEOPLE[name] ?? null); };
  window.RAIL_APPLE_LOGIN = true;
  window.RAIL_FIREBASE_TEST_MODULES = {
    initializeApp: () => ({}), getAuth: () => ({}), getFirestore: () => ({}), serverTimestamp: () => Date.now(),
    getIdToken: async (user) => `fake-${user.uid}`,
    onAuthStateChanged: (_, f) => { hear = f; f(PEOPLE[localStorage.getItem(KEY)] ?? null); },
    GoogleAuthProvider: class { name = 'google'; }, OAuthProvider: class { name = 'apple'; addScope() {} },
    signInWithPopup: async (_, provider) => become(provider.name),
    signOut: async () => become(null),
    doc: (_, ...path) => path.join('-'),
    runTransaction: async (_, work) => {
      for (let i = 0; i < 5; i++) {
        const seen = new Map(), sets = [];
        await work({
          get: async (ref) => { const x = await (await fetch(`/__fake/cloud/${ref}`)).json(); seen.set(ref, x.v); return { exists: () => !!x.data, data: () => x.data }; },
          set: (ref, data) => sets.push([ref, data]),
        });
        let ok = true;
        for (const [ref, data] of sets) ok &&= (await fetch(`/__fake/cloud/${ref}`, { method: 'POST', body: JSON.stringify({ v: seen.get(ref), data }) })).ok;
        if (ok) return;
      }
      throw new Error('busy');
    },
  };
})();
