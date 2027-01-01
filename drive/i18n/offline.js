// 下載整條線、沒網路時的選單。順序：繁中、英、日、韓
export default {
  'offline.get': ['下載這條線（{n} MB）', 'Download this line ({n} MB)', 'この路線をダウンロード（{n} MB）', '이 노선 다운로드({n}MB)'],
  'offline.get.d': ['先下載好，沒網路也能開', 'Download it to drive without a connection', 'ダウンロードしておけば、オフラインでも運転できます', '미리 받아 두면 인터넷 없이도 운전할 수 있습니다'],
  'offline.busy.d': ['下載中 {n}%，先別關掉這一頁', 'Downloading {n}%. Keep this page open.', 'ダウンロード中 {n}%。このページは開いたままにしてください', '다운로드 중 {n}%. 이 페이지를 닫지 마세요'],
  'offline.stop': ['先停', 'Stop', '中止', '중지'],
  'offline.done.d': ['已下載。沒網路時開 {car}', 'Downloaded. Offline, you drive the {car}.', 'ダウンロード済み。オフラインでは{car}で運転します', '다운로드 완료. 인터넷이 없을 때는 {car}(으)로 운전합니다'],
  'offline.bookmark': ['。把「開列車」這頁加入書籤，離線時從書籤開啟', ' Bookmark this page to open Drive a Train offline.', '。オフラインで開くには、この運転ページをブックマークしてください', '. 오프라인에서 열 수 있도록 이 운전 페이지를 북마크하세요'],   // 接在「已下載」那一句後面
  'offline.drop': ['刪除', 'Remove', '削除', '삭제'],
  'offline.old': ['更新', 'Update', '更新', '업데이트'],
  'offline.old.d': ['已下載，網站有新版', 'Downloaded. A newer version is available.', 'ダウンロード済み。新しい版があります', '다운로드 완료. 새 버전이 있습니다'],
  'offline.again': ['接著下載', 'Resume', '続きから', '이어서 받기'],
  'offline.fail': ['下載中斷了，已經抓好的會留著', 'The download stopped. What you already have is kept.', 'ダウンロードが中断しました。取得済みの分は残っています', '다운로드가 중단되었습니다. 받은 파일은 남아 있습니다'],
  'offline.full': ['空間不夠，要空出約 {n} MB', 'Not enough space. Free up about {n} MB.', '空き容量が足りません。約 {n} MB 必要です', '저장 공간이 부족합니다. 약 {n}MB가 필요합니다'],
  'offline.now': ['現在連不上網路，只列出下載過的路線', 'No connection. Only downloaded lines are shown.', 'オフラインです。ダウンロード済みの路線だけを表示しています', '인터넷에 연결되지 않아 다운로드한 노선만 표시합니다'],
  'offline.retry': ['重新連線', 'Reconnect', '再接続', '다시 연결'],
};
