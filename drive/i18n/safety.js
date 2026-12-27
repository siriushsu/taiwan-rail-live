// 保安與號誌的文字。介入理由直接用代號當鍵（safety.reason、safety.warn）。
export default {
  overspeed: ['開得比速限快了', 'Over the speed limit', '制限速度を超えています', '제한 속도를 넘었어요'],
  curve: ['前面要慢，快減速', 'Slower ahead. Brake now', 'この先は低速。減速して', '앞은 서행 구간이에요. 감속하세요'],
  signal: ['前面的燈要你慢下來', 'The signal ahead says slow down', '前方の信号に合わせて減速', '앞쪽 신호에 맞춰 감속하세요'],
  train: ['前面有車', 'Train ahead', '前に列車がいます', '앞에 열차가 있어요'],
  end: ['前面沒有軌道了', 'The track ends ahead', 'この先で線路が終わります', '앞에서 선로가 끝나요'],
  code: ['比現在能開的速度快了', 'Faster than you may go now', '今出せる速度を超えています', '지금 낼 수 있는 속도를 넘었어요'],
  mode: ['剛闖過紅燈，現在只能慢慢開', 'You passed a red. Go slowly for now', '赤信号を越えたので、今は徐行です', '빨간불을 지나쳐서 지금은 천천히만'],
  spad: ['闖過紅燈了', 'You passed a red signal', '赤信号を越えました', '빨간불을 지나쳤어요'],
  rollback: ['車往後退了', 'Rolling back', '後ろへ下がりました', '뒤로 밀렸어요'],
  doors: ['車門還開著，不能加速', 'Doors open, no power', 'ドアが開いているので加速できません', '문이 열려 있어 가속할 수 없어요'],
  vigilance: ['太久沒動把手，按「確認」', 'No input for a while. Press Confirm', '長く操作がありません。「確認」を押して', '오래 조작이 없어요. ‘확인’을 누르세요'],
  neutral: ['這一段沒有電，先不要加速', 'No power here. Turn the power off', 'ここは電気が来ません。加速を切って', '여기는 전기가 없어요. 가속을 끄세요'],

  // 軌旁標誌與司機該做的事
  'duty.horn': ['快到平交道了，鳴笛', 'Crossing ahead, sound the horn', '踏切が近い。警笛を', '건널목 앞, 기적을 울리세요'],
  'duty.neutral': ['前面沒有電，先不要加速', 'No power ahead. Turn the power off', 'この先は無電区間。加速を切って', '앞은 전기가 없어요. 가속을 끄세요'],

  'mode.normal': ['正常', 'Normal', '通常', '정상'],
  'mode.restricted': ['限制模式', 'Restricted', '制限モード', '제한 모드'],
  'mode.isolated': ['保安裝置隔離', 'Isolated', '保安装置開放', '보안장치 개방'],
};
