// 產生 data/incident_help.json：在車上或車站碰到狀況時，照系統、車種、位置該找誰（網頁與 App 共用）。
// 用法：node scripts/build_incident_help.mjs [--check]。文字是 [繁中, 英, 日, 韓]。
// 每一張都照營運單位的官方頁面寫（2026-12-28 查）；查不到的不寫位置、不猜。cards 由上而下比對，第一張符合的就是（規則在 incident-near.mjs 的 helpFor）。
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'data/incident_help.json');
const H = { // 標題：先找誰
  conductor: ['先找列車長', 'Contact the conductor first', 'まず車掌に知らせる', '먼저 차장에게 알리기'],
  station: ['先找站務人員', 'Contact station staff first', 'まず駅係員に知らせる', '먼저 역무원에게 알리기'],
  attendant: ['先找列車組員', 'Contact the train crew first', 'まず乗務員に知らせる', '먼저 승무원에게 알리기'],
  driver: ['先找司機員', 'Contact the driver first', 'まず運転士に知らせる', '먼저 기관사에게 알리기'],
  control: ['先找行控中心', 'Contact the control center first', 'まず運行指令所に知らせる', '먼저 관제센터에 알리기'],
  controlOrStaff: ['先找行控中心或隨車人員', 'Contact the control center or onboard staff first', 'まず運行指令所か添乗員に知らせる', '먼저 관제센터나 탑승 직원에게 알리기'],
  intercom: ['先按緊急對講機', 'Use the emergency intercom first', 'まず非常通話装置を押す', '먼저 비상 인터폰 누르기'],
  service: ['先打新北捷運客服', 'Call New Taipei Metro first', 'まず新北メトロに電話する', '먼저 신베이 메트로에 전화하기'],
  staff: ['先找車上或車站的工作人員', 'Contact train or station staff first', 'まず車内か駅の係員に知らせる', '먼저 열차나 역 직원에게 알리기'],
  line1933: ['打 1933', 'Call 1933', '1933 に電話する', '1933에 전화하기'],
};
const TRA_CALL = ['手機撥 02-2191-0096，講車次和第幾車。', 'Dial 02-2191-0096 from a mobile. Give the train number and car number.', '携帯から 02-2191-0096。列車番号と号車を伝えます。', '휴대전화로 02-2191-0096. 열차 번호와 호차를 말하세요.'];
const NOBODY = ['找不到人，就打台鐵客服', 'If you cannot find anyone, call Taiwan Railway', '見つからないときは台鉄に電話する', '직원이 없으면 타이완 철도에 전화하기'];
const CAR_INTERCOM = ['按車廂裡的緊急對講機', 'Press the emergency intercom in the car', '車内の非常通話装置を押す', '객차 안 비상 인터폰 누르기'];
const RED_DEEP = ['按車門旁的紅色按鈕，按到底再放開', 'Push the red button by the door all the way in, then release', 'ドア横の赤いボタンを奥まで押して離す', '문 옆 빨간 버튼을 끝까지 눌렀다 떼기'];
const FOUR = ['每節車廂四具。', 'Four in every car.', '各車両に 4 か所。', '객차마다 4곳.'];
const DRIVER = ['會接到司機員。', 'You reach the driver.', '運転士につながります。', '기관사와 연결됩니다.'];
const CONTROL = ['會接到行控中心。', 'You reach the control center.', '運行指令所につながります。', '관제센터와 연결됩니다.'];

const cards = [
  { id: 'tra-1933', sys: 'tra', kinds: ['obstacle'], phone: '1933', head: H.line1933, steps: [
    [['撥 1933', 'Call 1933', '1933 に電話する', '1933에 전화하기'], ['台鐵 24 小時通報，手機和市話都能打。只收軌道、平交道、橋樑和隧道上的障礙物。', 'Taiwan Railway\'s 24-hour line, from mobile or landline. Only for obstacles on tracks, crossings, bridges and in tunnels.', '台鉄の 24 時間通報窓口。携帯・固定電話どちらも可。線路・踏切・橋・トンネルの障害物専用です。', '타이완 철도 24시간 신고 전화. 휴대전화와 일반전화 모두 가능. 선로·건널목·교량·터널의 장애물만 받습니다.']]] },
  { id: 'tra-station', sys: 'tra', at: 'station', head: H.station, steps: [
    [['找月台或剪票口的站務員', 'Find staff on the platform or at the ticket gate', 'ホームか改札口の駅係員に知らせる', '승강장이나 개찰구의 역무원 찾기']],
    [NOBODY, ['手機撥 02-2191-0096。', 'Dial 02-2191-0096 from a mobile.', '携帯から 02-2191-0096。', '휴대전화로 02-2191-0096.']]] },
  { id: 'tra-intercom', sys: 'tra', at: 'car', stock: ['EMU3000', 'EMU900'], head: H.conductor, steps: [
    [['按車廂裡的緊急對講機', ...CAR_INTERCOM.slice(1)], ['會接到列車長。', 'You reach the conductor.', '車掌につながります。', '차장과 연결됩니다.']],
    [['沒人回應，就打台鐵客服', 'If no one answers, call Taiwan Railway', '応答がないときは台鉄に電話する', '응답이 없으면 타이완 철도에 전화하기'], TRA_CALL]] },
  { id: 'tra-car', sys: 'tra', at: 'car', head: H.conductor, steps: [
    [['找列車長', 'Find the conductor', '車掌を探す', '차장 찾기'], ['看得到對講機就按。', 'If you see an intercom, press it.', '通話装置が見えたら押します。', '인터폰이 보이면 누르세요.']],
    [NOBODY, TRA_CALL]] },
  { id: 'thsr-car', sys: 'thsr', at: 'car', head: H.attendant, steps: [
    [['往上推開透明蓋，按紅色按鈕', 'Slide the clear cover up and press the red button', '透明カバーを上に開け、赤いボタンを押す', '투명 덮개를 위로 열고 빨간 버튼 누르기'], ['在每節車廂的通道門旁，叫「旅客緊急對講機」。', 'By the aisle door in every car, labeled Passenger Emergency Intercom.', '各車両の通路ドア横にある「旅客緊急對講機」です。', '객차마다 통로문 옆에 있는 “旅客緊急對講機”입니다.']],
    [['跟列車組員說第幾車、什麼事', 'Tell the crew your car number and what happened', '乗務員に号車と状況を伝える', '승무원에게 호차와 상황 말하기']]] },
  { id: 'thsr-station', sys: 'thsr', at: 'station', head: H.station, steps: [
    [['有人或大東西掉下軌道，按緊急停車按鈕', 'If a person or large object falls on the track, press the emergency stop button', '人や大きな物が線路に落ちたら緊急停止ボタンを押す', '사람이나 큰 물건이 선로에 떨어지면 비상정지 버튼 누르기'], ['壓破蓋板再按，月台上每 50 公尺一個。', 'Break the cover, then press. One every 50 m along the platform.', 'カバーを押し破って押します。ホームに 50 m ごと。', '덮개를 눌러 깨고 누르세요. 승강장에 50 m마다 있습니다.']],
    [['其他狀況用月台的緊急電話', 'For anything else, use the emergency phone on the platform', 'それ以外はホームの非常電話を使う', '그 밖에는 승강장의 비상 전화 사용하기']]] },
  { id: 'trtc-br', sys: 'trtc', at: 'car', lines: ['BR'], head: H.control, steps: [
    [['按紅色按鈕，靠近說話', 'Press the red button and speak close to it', '赤いボタンを押し、近づいて話す', '빨간 버튼을 누르고 가까이서 말하기'], ['在前後兩端的車門旁，會接到行控中心。', 'By the doors at both ends of the car. You reach the control center.', '車両の前後両端のドア横。運行指令所につながります。', '객차 앞뒤 양 끝의 문 옆. 관제센터와 연결됩니다.']]] },
  { id: 'trtc-car', sys: 'trtc', at: 'car', head: H.driver, steps: [
    [RED_DEEP, FOUR], [['等三秒，靠近說話', 'Wait three seconds, then speak close to it', '3 秒待ち、近づいて話す', '3초 기다린 뒤 가까이서 말하기'], DRIVER]] },
  { id: 'trtc-station', sys: 'trtc', at: 'station', head: H.station, steps: [
    [['按緊急對講機的通話鈕', 'Press the call button on the emergency intercom', '非常通話装置の通話ボタンを押す', '비상 인터폰의 통화 버튼 누르기'], ['在月台的牆面或柱子上，會接到北捷人員。', 'On a platform wall or pillar. You reach metro staff.', 'ホームの壁や柱にあります。係員につながります。', '승강장 벽이나 기둥에 있습니다. 직원과 연결됩니다.']],
    [['有人或東西掉下軌道，按緊急停車按鈕', 'If a person or object falls on the track, press the emergency stop button', '人や物が線路に落ちたら緊急停止ボタンを押す', '사람이나 물건이 선로에 떨어지면 비상정지 버튼 누르기'], ['文湖線和半高月台門的車站，每側月台兩個。', 'On the Wenhu Line and at stations with half-height platform doors, two on each platform side.', '文湖線とハーフハイトホームドアの駅では、ホームの各側に 2 か所。', '원후선과 반높이 스크린도어 역은 승강장 쪽마다 2곳.']]] },
  { id: 'ntmetro-y', sys: 'ntmetro', lines: ['Y'], head: H.controlOrStaff, steps: [
    [CAR_INTERCOM, CONTROL], [['在車站就按車站的緊急對講機，或找站務人員', 'In the station, use the station\'s emergency intercom or find staff', '駅では駅の非常通話装置を押すか、駅係員に知らせる', '역에서는 역의 비상 인터폰을 누르거나 역무원 찾기']]] },
  { id: 'ntmetro-car', sys: 'ntmetro', at: 'car', head: H.intercom, steps: [[CAR_INTERCOM]] },
  { id: 'ntmetro-station', sys: 'ntmetro', at: 'station', head: H.service, steps: [
    [['撥 02-2805-9877', 'Call 02-2805-9877', '02-2805-9877 に電話する', '02-2805-9877에 전화하기'], ['每天 07:00 到 23:00。看得到站務人員就直接找。', '07:00 to 23:00 daily. If you see station staff, go to them.', '毎日 07:00〜23:00。駅係員がいれば直接知らせます。', '매일 07:00~23:00. 역무원이 보이면 바로 알리세요.']]] },
  { id: 'tymc-car', sys: 'tymc', at: 'car', head: H.driver, steps: [
    [['按紅色按鈕約三秒，等接通', 'Hold the red button for about three seconds and wait to connect', '赤いボタンを約 3 秒押し、つながるのを待つ', '빨간 버튼을 약 3초 누르고 연결 기다리기'], ['在車門左側，每節車廂三具。', 'To the left of the doors, three in every car.', 'ドアの左側、各車両に 3 か所。', '문 왼쪽, 객차마다 3곳.']],
    [['對著下面的對講器說話', 'Speak into the intercom below it', '下の通話口に向かって話す', '아래 인터폰에 대고 말하기'], DRIVER]] },
  { id: 'tymc-station', sys: 'tymc', at: 'station', head: H.station, steps: [
    [['按緊急通話鍵', 'Press the emergency call button', '非常通話ボタンを押す', '비상 통화 버튼 누르기'], ['在電梯、電扶梯和緊急停車按鈕旁，會接到詢問處。', 'By the elevators, escalators and emergency stop buttons. You reach the information desk.', 'エレベーター、エスカレーター、緊急停止ボタンの横。案内所につながります。', '엘리베이터, 에스컬레이터, 비상정지 버튼 옆. 안내소와 연결됩니다.']],
    [['有人掉下軌道或腳卡住，按緊急停車按鈕', 'If someone falls on the track or gets a foot stuck, press the emergency stop button', '線路への転落や足が挟まったときは緊急停止ボタンを押す', '선로 추락이나 발 끼임은 비상정지 버튼 누르기'], ['每個月台兩座。', 'Two on every platform.', '各ホームに 2 か所。', '승강장마다 2곳.']]] },
  { id: 'tmrt-car', sys: 'tmrt', at: 'car', head: H.control, steps: [
    [['按住「呼叫」鈕，到紅燈閃', 'Hold the 呼叫 (call) button until the red light flashes', '「呼叫」ボタンを赤ランプが点滅するまで押し続ける', '빨간 불이 깜빡일 때까지 “呼叫”(호출) 버튼 누르고 있기'], ['車門旁的紅色圓鈕，不要按一下就放。', 'The round red button by the door. Do not just tap it.', 'ドア横の赤い丸ボタン。すぐに離さないでください。', '문 옆 빨간 둥근 버튼. 바로 떼지 마세요.']],
    [['紅燈一直亮了再說話', 'Speak once the red light stays on', '赤ランプが点灯したら話す', '빨간 불이 계속 켜지면 말하기'], CONTROL]] },
  { id: 'tmrt-station', sys: 'tmrt', at: 'station', head: H.station, steps: [
    [['按「對講機 INTERCOM」的通話鈕', 'Press the call button marked INTERCOM', '「INTERCOM」の通話ボタンを押す', '“INTERCOM” 통화 버튼 누르기'], ['會接到站務人員。', 'You reach station staff.', '駅係員につながります。', '역무원과 연결됩니다.']],
    [['有人掉下軌道，掀開蓋板按紅鈕', 'If someone falls on the track, lift the cover and press the red button', '線路に人が落ちたら、カバーを開けて赤いボタンを押す', '사람이 선로에 떨어지면 덮개를 열고 빨간 버튼 누르기'], ['在第 3 和第 8 道月台門左側，按到警鈴響。', 'To the left of platform doors 3 and 8. Press until the alarm sounds.', '3 番と 8 番のホームドアの左側。警報が鳴るまで押します。', '3번과 8번 스크린도어 왼쪽. 경보가 울릴 때까지 누르세요.']]] },
  { id: 'krtc-car', sys: 'krtc', at: 'car', head: H.driver, steps: [
    [RED_DEEP, FOUR], [['綠燈亮了，靠近說話', 'When the green light is on, speak close to it', '緑のランプがついたら、近づいて話す', '초록 불이 켜지면 가까이서 말하기'], DRIVER]] },
  { id: 'krtc-station', sys: 'krtc', at: 'station', head: H.station, steps: [
    [['按緊急對講機的通話鍵', 'Press the call button on the emergency intercom', '非常通話装置の通話ボタンを押す', '비상 인터폰의 통화 버튼 누르기'], ['每側月台四座，會接到服務台。', 'Four on each platform side. You reach the service desk.', 'ホームの各側に 4 か所。サービスカウンターにつながります。', '승강장 쪽마다 4곳. 서비스 데스크와 연결됩니다.']],
    [['有人掉下軌道，按緊急停車按鈕', 'If someone falls on the track, press the emergency stop button', '線路に人が落ちたら緊急停止ボタンを押す', '사람이 선로에 떨어지면 비상정지 버튼 누르기'], ['每側月台三處。', 'Three on each platform side.', 'ホームの各側に 3 か所。', '승강장 쪽마다 3곳.']]] },
  { id: 'klrt', sys: 'klrt', head: H.driver, steps: [
    [['車上：按車門旁對講機的通話鍵', 'On board: press the call button on the intercom by the door', '車内：ドア横の通話装置のボタンを押す', '차내: 문 옆 인터폰의 통화 버튼 누르기'], ['每個車門旁都有，會接到司機員。', 'One by every door. You reach the driver.', 'すべてのドア横にあります。運転士につながります。', '문마다 있습니다. 기관사와 연결됩니다.']],
    [['月台：按月台中間的緊急對講機', 'On the platform: press the emergency intercom in the middle', 'ホーム：中央の非常通話装置を押す', '승강장: 가운데 비상 인터폰 누르기'], ['會接到輕軌行控中心。', 'You reach the light rail control center.', 'ライトレールの運行指令所につながります。', '경전철 관제센터와 연결됩니다.']]] },
  { id: 'afr', sys: 'afr', head: H.staff, steps: [
    [['找車上或車站的工作人員', 'Find train or station staff', '車内か駅の係員を探す', '열차나 역 직원 찾기']],
    [['有立即危險，直接打 110 或 119', 'In immediate danger, call 110 or 119 right away', '差し迫った危険があるときは 110 か 119 へ', '급박한 위험이 있으면 바로 110이나 119에 전화하기']]] },
];
// 客服電話：2026-12-28 逐一對過官網。sms：警政署「各警察機關傳真、簡訊報案號碼」
const phones = {
  tra: ['02-2191-0096', ['台鐵客服', 'Taiwan Railway', '台鉄', '타이완 철도']], 1933: ['1933', ['撥 1933', 'Call 1933', '1933 に電話', '1933 전화']], trtc: ['02-218-12345', ['北捷客服', 'Taipei Metro', '台北メトロ', '타이베이 메트로']],
  ntmetro: ['02-2805-9877', ['新北捷運客服', 'New Taipei Metro', '新北メトロ', '신베이 메트로']], tymc: ['03-286-8789', ['桃捷客服', 'Taoyuan Metro', '桃園メトロ', '타오위안 메트로']], tmrt: ['04-3706-3606', ['中捷客服', 'Taichung Metro', '台中メトロ', '타이중 메트로']],
  krtc: ['07-793-8888', ['高捷客服', 'Kaohsiung Metro', '高雄メトロ', '가오슝 메트로']], klrt: ['07-793-9676', ['輕軌客服', 'Kaohsiung Light Rail', '高雄ライトレール', '가오슝 경전철']],
};
const sms = { 臺北市: '0911510914', 新北市: '0911510105', 桃園市: '0917110880', 臺中市: '0911510915', 臺南市: '0911510916', 高雄市: '0911510917', 基隆市: '0911510918', 新竹市: '0911510919', 嘉義市: '0911510920', 新竹縣: '0911510921', 苗栗縣: '0911510922',
  彰化縣: '0911510933', 南投縣: '0911510923', 雲林縣: '0911510924', 嘉義縣: '0911510925', 屏東縣: '0911510926', 宜蘭縣: '0911510927', 花蓮縣: '0911510928', 臺東縣: '0911510929' };

const json = JSON.stringify({ cards, phones, sms }) + '\n';
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== json) { console.error('data/incident_help.json 過期，重跑 node scripts/build_incident_help.mjs'); process.exit(1); }
  console.log('data/incident_help.json 是最新的');
} else { writeFileSync(OUT, json); console.log(`${cards.length} 張、${(json.length / 1024).toFixed(0)} KB`); }
