export function rideLayer90(s, src) {
  const hook = /let ([\w$]+)=[\w$]+\(([\w$]+),([\w$]+)\);/g;
  let n = 0;
  const out = s.replace(hook, (m, meet, scene, trip, at) => {
    const tail = s.slice(at + m.length, at + m.length + 160);
    if (!tail.includes("visit25") || !tail.includes(meet + ".plan?.destination")) return m;
    n++;
    return "let " + meet + "=await (await import(" + JSON.stringify(src) + ")).mount90(" + scene + "," + trip + ",(0," + m.slice(m.indexOf("=") + 1, -1) + "));";
  });
  if (n !== 1) throw Error("無法唯一辨認試乘組裝點 " + n);
  return out;
}
