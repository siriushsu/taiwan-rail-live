// 成績的評語：說這一趟開得怎樣，跟著成績頁與分享走。鍵是 say.細等第.第幾句，每一等三到六句，隨機挑一句。
// 中文多半化用港片台詞與台灣流行語；其他語言不直翻，換成當地看得懂的玩笑
const SAYS = {
  you: [
    ['開得很好，明天直接來上班', 'So good you start work tomorrow', 'お見事。明日から出勤してください', '정말 잘했어요. 내일부터 출근하세요'],
    ['穩到乘客都睡過站了', 'So smooth everyone slept past their stop', '快適すぎて、みんな乗り過ごしました', '너무 편해서 다들 내릴 역을 지나쳤어요'],
    ['骨骼驚奇，萬中無一，鐵道就靠你了', 'Strong with you, the brakes are', '百年に一人の逸材。鉄道は任せました', '백 년에 한 번 나올 인재. 철도를 부탁해요'],
    ['你去坐高麗菜煮蛋那桌', 'No notes. Absolute cinema', '神運転。本日の優勝です', '오늘 운전, 찢었다'],
    ['ㄅ級分！下去領五百', 'Ate, and left no crumbs', '満点。座布団1枚！', '만점. 박수 받고 퇴근하세요'],
    ['因為我是天才', 'Because I am a genius', '天才ですから', '난 천재니까'],
  ],
  jiaTop: [
    ['曾經有個「優」在你面前，你沒有珍惜', 'You could have been an Excellent', '逃した「優」は大きい', '놓친 고기가 원래 더 커요'],
    ['再來！我要開十班', 'You will be back. For those last points', 'おかわり！あと10本走らせて', '한 번 더! 열 편은 더 몰 수 있어요'],
    ['他很準嘟嘟嘟', 'Ate, and left one tiny crumb', '尊い。あと少しで、もっと尊い', '미쳤다. 딱 조금만 더'],
    ['YBSG，就差那麼一點點', 'Main character energy, almost', 'ほぼ優勝。ほぼ', '거의 레전드. 거의요'],
  ],
  jiaUp: [
    ['今天可以多吃一個便當', 'You have earned a second lunch box', '今日は駅弁をもう1つどうぞ', '오늘은 도시락 하나 더 드세요'],
    ['小孩才做選擇，又穩又準你全都要', 'Smooth or on time? You said yes', '定時も停止位置も、両方ほしい人', '정시도 정위치도, 둘 다 가질래요'],
    ['留友看，真的有人這麼會開', 'Understood the assignment', '拡散希望。運転がうますぎる人', '이 운전, 널리 알려 주세요'],
  ],
  jia: [
    ['開得很好，驕傲一分鐘就好', 'Nice driving. Be proud for one minute', '上手でした。得意顔は1分だけ', '잘했어요. 우쭐하는 건 1분만'],
    ['放心，沒有人發現你是新手', 'Relax, nobody noticed you are new', '大丈夫、新人だとばれていません', '괜찮아요. 초보인 줄 아무도 몰라요'],
    ['不是針對誰，月台上的各位都服了', 'Nothing personal, but the platform is impressed', 'ホームの皆さん、これが実力です', '승강장에 계신 분들, 다 반했어요'],
    ['高級大人開車，就是這個樣子', 'Certified smooth operator', 'これが大人の運転です', '어른의 운전이란 이런 거죠'],
    ['很可以，這段真的很可以', 'Solid. Like, actually solid', 'いい。すごくいい。語彙が消えました', '이 구간, 인정합니다'],
  ],
  jiaLow: [
    ['甲下也是甲，先收下', 'Still counts as Great. Take it', 'ぎりぎりでも、良は良です', '턱걸이라도 ‘우’는 ‘우’예요'],
    ['勉強算甲，不要太大聲', 'Barely Great. Keep your voice down', 'かろうじて良。小声で喜びましょう', '간신히 ‘우’. 조용히 기뻐하세요'],
    ['給我一個機會，我想停得更準', 'One more chance. I can stop better', 'もう一度チャンスを。次は決めます', '한 번만 더 기회를. 다음엔 딱 세울게요'],
    ['做人最重要是開心，甲下也開心', 'Grades are like a box of chocolates', '人生、楽しければ良。成績も良', '인생은 즐거우면 됐죠. 점수도 됐고요'],
  ],
  yiTop: [
    ['離甲只差一次深呼吸', 'One deep breath away from Great', '深呼吸1回で、良に届きます', '심호흡 한 번이면 ‘우’예요'],
    ['乘客沒客訴，就是最大的讚美', 'No complaints filed. High praise', '苦情ゼロ。最高のほめ言葉です', '민원 0건. 최고의 칭찬이에요'],
    ['失去的分數，下一段要親手拿回來', 'May the brakes be with you next time', 'なくした点は、次の区間で取り返す', '잃어버린 점수, 다음 구간에서 되찾아요'],
    ['開車沒有夢想，跟鹹魚有什麼分別', 'Dream bigger than the timetable', '攻めない運転士は、ただの乗客だ', '꿈 없는 기관사는 그냥 승객이에요'],
    ['ㄆ級分，中上，不要挑', 'Not viral, but solid', '中の上。ぜいたくは言わない', '중간보다 위. 그거면 됐죠'],
    ['我不覺得這是一個有共識的開法', 'I do not think we agreed on driving like this', 'この運転、合意した覚えはありません', '이런 운전에 합의한 기억은 없는데요'],
  ],
  yi: [
    ['有開到，也有停到', 'It went. It stopped', '走りました。止まりました', '출발했고, 멈췄어요'],
    ['平平安安，普普通通', 'Safe, sound and ordinary', '無事で、ふつうです', '무사하고 평범했어요'],
    ['年輕人終歸是年輕人，太衝動了', 'Patience, young driver', '若いですね。ブレーキに出ています', '젊네요. 브레이크에서 티가 나요'],
    ['說好拿甲，下次又下次，都快十次了老大', 'Great next time, you said. Ten times now', '「次こそ良」と聞いて、もう10回目', '다음엔 잘한다더니 벌써 열 번째예요'],
    ['時好時壞，像極了愛情', 'Good days, bad days. It is complicated', 'いい日も、だめな日も。恋みたいです', '좋았다가 나빴다가, 꼭 사랑 같네요'],
  ],
  yiLow: [
    ['到是到了，過程先不要問', 'You got there. Let us not ask how', '着きました。途中のことは聞かないで', '도착은 했어요. 과정은 묻지 마세요'],
    ['猜中了開頭，猜不著這結局', 'Great start. What a plot twist', '始まりは読めた。結末は読めなかった', '시작은 알았는데 결말은 몰랐네요'],
    ['以前沒得選，下一次我想當個好司機', 'Tomorrow is another run', '次こそ、いい運転士になります', '다음엔 착한 기관사가 될게요'],
    ['歸剛欸，結果是乙下', 'All that driving, for this', 'これだけ走って、この評価', '그렇게 몰았는데 이 점수라니'],
    ['ㄇ級分，就是普通', 'Perfectly mid', 'ザ・ふつう', '더도 말고 덜도 말고, 딱 보통'],
  ],
  bingTop: [
    ['有進步空間，而且空間很大', 'Room to improve. Lots of room', '伸びしろがあります。かなりあります', '발전할 여지가 있어요. 아주 많이요'],
    ['分數都是幻覺，嚇不倒我的', 'There is no score', '点数は幻です。こわくない', '점수는 환상이에요. 안 무서워요'],
    ['阿公 67，你也差不多 67', 'Six seven. Your score, roughly', 'シックスセブン。点数もそのくらい', '식스 세븐. 점수도 그쯤이에요'],
    ['乘客嚇到吃手手', 'Passengers are out of fingernails', 'お客さんが爪をかんでいます', '승객들이 손톱을 물어뜯고 있어요'],
  ],
  bing: [
    ['車到了，魂還在上一站', 'The train arrived. Their souls are one stop behind', '列車は着きました。心はまだ前の駅です', '열차는 도착했는데 넋은 아직 전 역이에요'],
    ['媽祖：這段我盡力了', 'Guardian angel: I did what I could', '神様「できることはやりました」', '수호신: 저는 최선을 다했어요'],
    ['撐到終點，跟台灣小被被一樣堅強', 'Not great, not terrible. It arrived', '物干しの布団のように、よく耐えました', '빨랫줄 이불처럼 잘 버텼어요'],
    ['我就爛，但我有到站', 'Bad, but at the station', '下手ですが、着きました', '못하면 어때요. 도착했잖아요'],
  ],
  bingLow: [
    ['再差一點就是丁了，恭喜', 'Almost Poor. Congratulations', 'あと少しで不可でした。おめでとう', '조금만 더 못했으면 낙제였어요. 축하해요'],
    ['乘客都在你背後，他們非常火', 'Passengers are right behind you. Furious', 'お客さんが後ろにいます。かなり怒っています', '승객들이 바로 뒤에 있어요. 잔뜩 화났어요'],
    ['月台是很危險的，你快回機廠吧', 'Houston, we have a braking problem', 'ホームは危険です。車庫へお帰りください', '승강장은 위험해요. 차고로 돌아가요'],
    ['這樣開，母湯喔', 'Sir, this is a railway', 'この運転、ダメ、ゼッタイ', '이렇게 몰면 안 돼요, 안 돼'],
  ],
  ding: [
    ['開得很好，下次別開了', 'Great job. Never do it again', 'お見事。もう運転しないでください', '참 잘했어요. 다음엔 운전하지 마세요'],
    ['乘客決定走路回家', 'Passengers decided to walk home', 'お客さんは歩いて帰ることにしました', '승객들이 걸어서 집에 가기로 했어요'],
    ['乘客：求求菩薩保佑我', 'Passengers: heaven help us', 'お客さん「神様仏様、お助けを」', '승객: 부처님, 제발 살려 주세요'],
    ['阿北初四了！', '“This is fine,” said nobody on board', '運転士さん、事件です！', '기관사님, 큰일 났어요!'],
    ['煞車！煞車你怎麼了煞車！', 'Brakes! Stay with me, brakes!', 'ブレーキ！しっかりしろ、ブレーキ！', '브레이크! 정신 차려, 브레이크!'],
  ],
};
/** 這一等能挑的句子；拉貨車時不挑講到乘客的 */
export const says = (mark, freight) => SAYS[mark].flatMap(([zh], i) => (freight && zh.includes('乘客') ? [] : [`say.${mark}.${i + 1}`]));
export default Object.fromEntries(Object.entries(SAYS).flatMap(([mark, list]) => list.map((row, i) => [`say.${mark}.${i + 1}`, row])));
