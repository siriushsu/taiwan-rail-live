// 保安與號誌的文字。介入理由直接用代號當鍵（safety.reason、safety.warn）。
export default {
  overspeed: ['超過速限', 'Over the speed limit', '速度超過', '제한 속도 초과'],
  curve: ['前方限速，請減速', 'Lower limit ahead, slow down', 'この先速度制限、減速', '전방 제한 속도, 감속하세요'],
  signal: ['前方號誌要求減速或停車', 'Signal ahead requires braking', '前方の信号に従い減速', '전방 신호에 따라 감속하세요'],
  train: ['前方有列車', 'Train ahead', '前方に列車', '전방에 열차'],
  end: ['路線盡頭', 'End of the line', '線路終端', '선로 끝'],
  code: ['超過速度碼', 'Over the speed code', '速度コード超過', '속도 코드 초과'],
  mode: ['超過限制模式的速度', 'Over the restricted-mode limit', '制限モードの速度超過', '제한 모드 속도 초과'],
  spad: ['冒進停止號誌', 'Passed a stop signal', '停止信号を冒進', '정지 신호 통과'],
  rollback: ['列車倒退', 'Rolling back', '後退しています', '열차가 뒤로 밀림'],
  doors: ['車門未關妥，不能出力', 'Doors open, no power', 'ドアが開いているため力行不可', '출입문이 열려 출력 불가'],
  vigilance: ['太久沒有操作，請按確認', 'No input, press acknowledge', '操作がありません。確認を押してください', '조작 없음, 확인을 누르세요'],
  neutral: ['中性區間，請關電門', 'Neutral section, power off', 'デッドセクション、ノッチオフ', '사구간, 동력을 차단하세요'],

  // 軌旁標誌與司機該做的事
  'duty.horn': ['平交道前，鳴笛', 'Level crossing, sound the horn', '踏切手前、警笛', '건널목 앞, 기적'],
  'duty.neutral': ['前方中性區間，關電門惰行', 'Neutral section ahead, power off', 'デッドセクション、ノッチオフ', '사구간, 동력 차단 후 타행'],

  'mode.normal': ['正常', 'Normal', '通常', '정상'],
  'mode.restricted': ['限制模式', 'Restricted', '制限モード', '제한 모드'],
  'mode.isolated': ['保安裝置隔離', 'Isolated', '保安装置開放', '보안장치 개방'],
};
