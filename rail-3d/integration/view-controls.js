// 移動原本的設定元素；事件與狀態沿用主站，避免兩個入口各自記住不同值。
// 2026-11-03 導覽改版：拿掉「導覽」分頁（地標、縣市搬到查詢首頁「去哪裡」，儲存地點搬到最愛「＋ 新增地點」）；
// 精選取景排在視角最後（#viewScenes），標示的「軌道與路線」改成原地展開（#msTracks），不再開面板。
export function mountViewControls({translate:t}) {
  if(window.railViewControls)return;
  const categories=[
    ['angle','視角','eye',['[data-rail3d="perspective"]','[data-rail3d="camera"]','#followHeadingRow','[data-proxy="immBtn"]','[data-proxy="ambientBtn"]','#viewScenes']],
    ['map','地圖','map',['.ri-basemap-row','#landscapeVerRow','[data-rail3d="ground"]','[data-rail3d="inspection"]','#map3dRow','#sunlightRow']],
    ['train','列車','train',['[data-rail3d="enabled"]','[data-rail3d="formation"]','[data-rail3d="size"]','[data-rail3d="models"]','#trainTag3dRow','#recastRow','#trainHaloRow','[data-proxy="dirBtn"]','#fictionalRow','#xmasSleighRow','.ri-3d-help']],
    ['labels','標示','tag',['[data-act="track"]','#msTracks','#crowdMapRow','#stationFlowRow','[data-proxy="xingBtn"]','[data-proxy="introBtn"]']],
    ['display','畫面','theme',['[data-act="theme"]','[data-act="fontscale"]','[data-act="panelOpacity"]','[data-proxy="powerBtn"]','[data-proxy="musicBtn"]']]
  ];
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const dock=el('aside','view-dock');dock.id='viewDock';dock.setAttribute('aria-label',t('觀看設定'));
  const toggle=el('button','view-toggle',t('觀看'));toggle.id='viewSettingsBtn';toggle.type='button';toggle.setAttribute('aria-controls','viewSettingsPanel');toggle.setAttribute('aria-expanded','false');
  const panel=el('section','view-panel');panel.id='viewSettingsPanel';panel.hidden=true;panel.setAttribute('aria-label',t('觀看設定'));
  const head=el('div','view-head'),title=el('strong','',t('觀看設定')),closeBtn=el('button','view-close','×');closeBtn.type='button';closeBtn.setAttribute('aria-label',t('關閉觀看設定'));head.append(title,closeBtn);
  const grip=el('span','view-grip'),nav=el('nav','view-tabs');nav.setAttribute('aria-label',t('觀看設定分類'));
  const body=el('div','view-body');body.id='viewSettingsBody';
  const rail=el('nav','view-rail');rail.setAttribute('aria-label',t('觀看設定'));
  const VIEW_H_KEY='trainmap-view-h-v1';let chosen=loadPanelFrac(VIEW_H_KEY),room=0,openH=0,space=0,pillH=0; // pillH：速度膠囊閒置會縮小，用看過最高的那個高度算卡底，卡才不會跟著跳
  const more=document.getElementById('moreBody'),pages=new Map(),buttons=new Map();let active='angle',opened=false,opener=null;
  for(const[key,name,icon,selectors]of categories){
    const page=el('div','view-page');page.id='view-'+key;page.hidden=true;
    for(const selector of selectors){const node=more.querySelector(selector);if(node)page.append(node);}
    body.append(page);pages.set(key,page);
    const pair=[];
    for(const container of[rail,nav]){const b=el('button','view-tab');b.type='button';b.dataset.view=key;b.setAttribute('aria-controls',page.id);b.setAttribute('aria-expanded','false');const symbol=el('span','view-symbol');symbol.innerHTML='<svg class="ri-icon" focusable="false"><use href="#ri-ui-'+icon+'"></use></svg>';symbol.setAttribute('aria-hidden','true');b.append(symbol,el('span','',t(name)));b.onclick=()=>{if(opened&&active===key&&container===rail)close();else open(key,b);};container.append(b);pair.push(b);}
    buttons.set(key,pair);
  }
  more.querySelector('.ri-3d-settings')?.remove();
  // 觀看模式整組移出後，移除空標題；其他帳號、診斷與資訊仍留在更多。
  for(const heading of more.querySelectorAll('.ms-sec')){if(heading.textContent.trim()===t('地圖顯示'))heading.textContent=t('其他設定');let next=heading.nextElementSibling;if(!next||next.classList.contains('ms-sec'))heading.hidden=true;}
  panel.append(grip,head,nav,body);dock.append(rail,panel);document.body.append(dock);document.getElementById('mapActions').append(toggle);
  function sync(){state._syncMoreSheet?.();for(const[key,page]of pages){page.hidden=key!==active;for(const b of buttons.get(key)){b.classList.toggle('on',opened&&key===active);b.setAttribute('aria-expanded',String(opened&&key===active));}}toggle.setAttribute('aria-expanded',String(opened));}
  function open(key=active,source=toggle){opener=source;active=key;document.getElementById('moreClose').click();if(!sheetIsSideRail())soloPanel('view');opened=true;panel.hidden=false;document.body.classList.add('view-open');sync();layout();}
  function close(restore=false){opened=false;panel.hidden=true;document.body.classList.remove('view-open');sync();if(restore){const shown=e=>!!(e?.isConnected&&e.getClientRects().length&&!e.closest('[hidden],[inert]')&&getComputedStyle(e).visibility!=='hidden');const to=[opener,buttons.get(active)?.[0],toggle].find(shown);to?.focus({preventScroll:true});}}
  toggle.onclick=()=>opened?close():open();closeBtn.onclick=()=>close(true);
  // 開子面板或進沉浸時先收觀看面板；原本的事件仍在相同元素上執行。
  body.addEventListener('click',e=>{const row=e.target.closest('.ms-row');if(!row)return;let keyboard=false;try{keyboard=row.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');}catch(_){}if(row.dataset.close==='1'||row.dataset.act==='fontscale'||row.dataset.proxy==='immBtn')close(keyboard);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.preventDefault();close(true);}});
  document.addEventListener('pointerdown',e=>{if(opened&&!dock.contains(e.target)&&!toggle.contains(e.target))close();});
  function layout(){
    // 側欄模式只有右側真的有卡片或跟車欄時才讓到它左邊（與 index.html 的 --rail-occupy 同一組狀態）；沒開卡片時留在右上工具列，否則 iPad 橫向會浮在畫面中間。
    const railBusy=['sheet-open','train-open','follow-on'].some(c=>document.body.classList.contains(c));
    const mobile=document.body.classList.contains('mobile-shell'),stage=document.querySelector('.stage').getBoundingClientRect();dock.classList.toggle('view-mobile',mobile);toggle.classList.toggle('view-side-entry',mobile&&sheetIsSideRail()&&railBusy);
    const right=Math.min(innerWidth-16,stage.right-12),left=right-52;dock.style.right=(innerWidth-right)+'px';
    // 桌面非全畫面時整頁會捲：觀看欄是 fixed，原本頂端夾在 16px，地圖捲出去後它還留在視窗頂，壓在縮放鈕、控制列與地圖下方的頁面內容上。
    // 桌面改成跟著地圖頂走（地圖捲走它就跟著出畫面）；手機殼與全畫面的 .stage 本來就固定在視窗裡，照舊。
    let top=mobile?Math.max(16,stage.top+16):stage.top+16,ceil=top;
    // 桌面右欄面板（看板、地點卡、公告）的右距要讓出觀看欄：寬度依語言而變，所以量實際的左緣，留 8px 間距，寫給 index.html 的 --view-clear。
    // 觀看欄收起時（搜尋、更多、放空）沿用上一次的值，面板不跟著跳。
    const stageEl=document.querySelector('.stage'),railBox=rail.getBoundingClientRect();
    if(!mobile&&railBox.width)stageEl.style.setProperty('--view-clear',Math.ceil(stage.right-parseFloat(getComputedStyle(stageEl).borderRightWidth||0)-railBox.left+8)+'px');
    for(const q of document.querySelectorAll('#topbar,.badge,#randBtn,#nearBtn,#followLockBtn,#fsFab,.maplibregl-ctrl-top-right,#alertBanner,#alertDetail')){const r=q.getBoundingClientRect(),s=getComputedStyle(q);if(!r.width||!r.height||s.display==='none'||s.visibility==='hidden'||Number(s.opacity)<.5)continue;if(r.right>left&&r.left<right&&r.top<stage.top+220){top=Math.max(top,r.bottom+12);if(!q.closest('#mapActions'))ceil=Math.max(ceil,r.bottom+12);}}
    if(mobile){const actions=document.getElementById('mapActions').getBoundingClientRect();top=Math.max(top,actions.bottom+10);}
    let bottom=Math.min(innerHeight-88,stage.bottom-88);if(!mobile)for(const q of document.querySelectorAll('.maplibregl-ctrl-bottom-right')){const r=q.getBoundingClientRect();if(r.width&&r.height&&r.top>top)bottom=Math.min(bottom,r.top-12);}if(mobile){dock.style.right='10px';const c=document.querySelector('.controls')?.getBoundingClientRect();if(c?.height){pillH=Math.max(pillH,c.height);bottom=Math.min(bottom,c.bottom-pillH-8);}}
    // 直式手機可拖高度：下緣不動、頂緣跟手；卡高仍貼合內容（--view-space 是上限），換分頁時卡頂不跳。
    // 開啟停在工具欄下方，往上可拖過工具欄到頂列下方（同看板）：手機上工具欄很長，卡只露兩列。拖到內容底就停，不然整張卡會飄離膠囊。
    const draggable=mobile&&!sheetIsSideRail();dock.classList.toggle('view-drag',draggable);openH=Math.max(120,Math.floor(bottom-top));room=draggable?Math.max(openH,Math.floor(bottom-ceil)):openH;space=draggable&&chosen!=null?Math.max(120,Math.min(room,chosen*innerHeight)):openH;top=Math.max(draggable?ceil:top,bottom-space);dock.style.setProperty('--view-top',Math.round(top)+'px');dock.style.setProperty('--view-space',Math.round(space)+'px');
  }
  initPanelDrag(panel,{key:VIEW_H_KEY,inHead:e=>!!e.target.closest('.view-head,.view-grip'),cur:()=>space,max:()=>Math.max(openH,Math.min(room,panel.offsetHeight-body.clientHeight+body.scrollHeight)),set:px=>{chosen=px/innerHeight;layout();}});
  let scheduled=false;function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;layout();});}
  new ResizeObserver(schedule).observe(document.getElementById('mapActions'));
  new ResizeObserver(schedule).observe(document.getElementById('topbar'));
  new ResizeObserver(schedule).observe(rail); // 換語言後分類名稱變寬，右欄面板的讓位要跟著重算
  // 只在這些狀態「剛出現」時收面板；已經開著的車站卡等底部卡片不算，否則在卡片上開觀看設定會立刻被自己關掉。
  let seen=new Set(document.body.classList);
  new MutationObserver(()=>{const now=document.body.classList,added=c=>now.contains(c)&&!seen.has(c);seen=new Set(now);if(opened&&['tools-open','search-open','train-open','explore-open','sheet-open','ambient'].some(added))close();schedule();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,{passive:true});
  window.railViewControls={open,close,get active(){return active;},get opened(){return opened;}};sync();layout();
}
