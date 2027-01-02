// 列車與地圖共用已發行的站房。保留行車的軌道、月台與雨棚，不重畫地圖月台。
(() => {
  const sites = {
    "0910": ["三坑","E253_N2171","fbac77927f53d2f4","tra-sankeng","111919a956cdbb95",59904],
    "0920": ["八堵","E252_N2170","e5ce12b94db644b7","tra-badu","48558d437f52b1b6",131142],
    "0930": ["七堵","E251_N2168","67f9d045141f1cfa","tra-qidu","e878a82881e6dfa5",484980],
    "0940": ["百福車站","E249_N2167","5e88d13a2ec8d17b","tra-baifu","d1a606266ab0d0ab",44178,["main-over","main-over1"]],
    "0950": ["五堵","E247_N2167","76692745c472034e","tra-wudu","2419ddfb617a5fa3",129454],
    "0960": ["汐止","E247_N2166","d18ec94161e7c96a","tra-xizhi","f011629cb4fecd02",98500],
    "0970": ["汐科","E246_N2166","9c670c191fb27a63","tra-xike","d43818b522b9b5e8",84810],
    "1030": ["浮洲","E230_N2161","2fa930cc2279b677","tra-fuzhou","fea40e7627963ca0",109924],
    "1040": ["樹林","E228_N2160","4d5a105db676e2a7","tra-shulin","a6a4acece456b9c4",447018],
    "1050": ["南樹林","E227_N2159","2a25ff051746b630","tra-nanshulin","16e4d827449f0405",226800],
    "1060": ["山佳","E226_N2158","113da460e13ff189","tra-shanjia","f69a6134492cffd5",72850],
    "1070": ["鶯歌","E223_N2156","a326be8f8bb79778","tra-yingge","be34f0597a56376e",122420],
    "1075": ["鳳鳴","E221_N2158","d790876418014a04","tra-fengming","139fcf16a5850e60",65238],
    "1080": ["桃園","E220_N2159","2f49fd175e974c01","tra-taoyuan","5c6901ae6a2f134d",335360],
    "1090": ["內壢","E215_N2158","c947abf7770da469","tra-neili","7f5d745f4af53558",119606],
    "1100": ["中壢","E213_N2156","a373b96a25ffa268","tra-zhongli","6cac4b88cb485c6d",403870],
    "1105": ["平鎮","E212_N2155","b1e1d7c52abb953b","tra-pingzhen","d4c8d61ced88424f",82380],
    "1110": ["埔心","E209_N2153","1799d8db587a48a8","tra-puxin","bd06a0cc7d159267",131702],
    "1120": ["楊梅","E206_N2153","55c54bd501728916","tra-yangmei","fa3aa4b941900f0b",94944],
    "1130": ["富岡","E201_N2155","6554f2ac52ec8260","tra-fugang","b9e0e8900d952437",64740],
    "1140": ["新富","E200_N2154","861566f2b66a2d31","tra-xinfu","08344d94d345299f",31054],
    "1150": ["北湖","E199_N2154","da11582f37de7fe2","tra-beihu","6a94b56281689d58",85820],
    "1160": ["湖口","E198_N2152","ec9abd369953f01e","tra-hukou","3d91fe37b788f3f2",180990],
    "1170": ["新豐","E195_N2149","bc66e3030db4ea11","tra-xinfeng","c6f31e913de9063b",150216],
    "1180": ["竹北","E196_N2146","7b5de0e444f9f95d","tra-zhubei","18f20a7ac71b950e",99846],
    "1190": ["北新竹車站","E194_N2144","3f0c0687840b2ef6","tra-beixinzhu","39b2fdbc75316f77",63894,["bridge-0","bridge-1","main-over","main-over1"]],
    "1191": ["千甲","E195_N2144","d41cb71d43495901","tra-qianjia","bba4826fe423bc89",35052],
    "1192": ["新莊","E197_N2142","5a5b03ce5312bae9","tra-xinzhuang-hsinchu","821145714aafcdd8",40878],
    "1193": ["竹中車站","E197_N2141","c974fa8ba94dc247","tra-zhuzhong","2d399011560c5b86",68888,["main-over"]],
    "1194": ["高鐵新竹・六家","E198_N2144","19b130e9c8b44088","hsinchu-hsr-v1","da7726ddf5f3b9b0",129248,["bldg-tra"]],
    "1201": ["上員","E199_N2141","68973659e74a9522","tra-shangyuan","f328b89075786f42",10192],
    "1203": ["竹東","E202_N2138","286bd1bffc8c8e3c","tra-zhudong","f6fdc9258fc831f8",256956],
    "1205": ["九讚頭","E206_N2136","a7082e9a7bfd979e","tra-jiuzantou","900984b57ff174aa",39746],
    "1206": ["合興","E207_N2136","d1ff4f3af97186aa","hexing-old","ca6a05007a1b0fc9",107884],
    "1208": ["內灣","E209_N2135","1802996e05354c52","tra-neiwan","ce38fd796cda9e3f",242980],
    "1210": ["新竹","E193_N2143","cbca1e607fbdf719","hsinchu-tra","6fc0b6c2890d5ff5",428424],
    "1220": ["三姓橋","E189_N2142","6160e0b3349dba25","tra-sanxingqiao","737db5d43b56c86e",55242],
    "1230": ["香山","E188_N2140","8c490bdad504ce7c","tra-xiangshan","89b1a08696ea610f",130684],
    "1240": ["崎頂","E185_N2136","1e1d1deb73adf564","tra-qiding","eecf2fd63aa500eb",84512],
    "1250": ["竹南","E185_N2133","cd48cc459afa8d4c","tra-zhunan","25e6f969d0632ce0",484066],
    "2110": ["談文","E184_N2131","1f83e2f4c19b2436","tra-tanwen","f7b2e913dddbd87f",242108],
    "2120": ["大山","E179_N2130","824d0c412bf08edb","tra-dashan","9602a1034355428f",185952],
    "2130": ["後龍","E178_N2127","c5b538bb68fef86a","tra-houlong","62ee2d5c32f27c58",218424],
    "2140": ["龍港","E176_N2127","86d3c96ae4692103","tra-longgang","93b4411e58c14c7e",57890],
    "2150": ["白沙屯","E172_N2123","ef43283e33e23c02","tra-baishatun","c378394374372e1a",67210],
    "2160": ["新埔","E171_N2121","c0c04d8a3a7ccc9b","tra-xinpu","62cdc040114b87a2",172136],
    "2170": ["通霄","E169_N2116","4e1fcbe881049c9f","tra-tongxiao","bd08edd5ea35d4ea",111046],
    "2180": ["苑裡","E167_N2112","59ffb8787d8f6771","tra-yuanli","e95eb5cd2c6ff75e",109676],
    "2190": ["日南","E167_N2106","5aaa1a638603d06c","tra-rinan","7fad1b70e8193ccd",172912],
    "2200": ["大甲","E165_N2104","4cb725b0d31858d3","tra-dajia","22bc474da79125ae",93336],
    "2210": ["臺中港","E163_N2100","b10bcedde24906eb","tra-taichunggang","c0b966561320a199",96862],
    "2220": ["清水","E161_N2097","bd2fca10c918ab24","tra-qingshui","48b06ef1966db6b6",117242],
    "2230": ["沙鹿","E160_N2094","bae026309dba082d","tra-shalu","16cc8efcf52bec92",102376],
    "2240": ["龍井","E159_N2091","43e365c68d6107ab","tra-longjing","a7a7d0ad692196ca",58428],
    "2250": ["大肚","E158_N2087","4f8b72d4aba7fafe","tra-dadu","c8a4911140f7b12c",72156],
    "2260": ["追分","E161_N2084","c91286e5f4423ba4","tra-zhuifen","63f39e8f050ddc8a",199320],
    "3140": ["造橋","E184_N2129","f95be1cdeff71ec3","tra-zaoqiao","78fddcdd2846d5cf",79726],
    "3150": ["豐富","E181_N2126","a2f5bfb5e6ca0cae","tra-fengfu","c94a8476560ba862",150060],
    "3160": ["苗栗","E181_N2123","9703fcd6e55ecca5","tra-miaoli","15e4d71a5b4877eb",248078],
    "3170": ["南勢","E178_N2119","df4af6e12d715059","tra-nanshi","90e7890437a0d761",71442],
    "3180": ["銅鑼","E178_N2116","01ff94f51252de80","tra-tongluo","ae94891fbd2039cd",53784],
    "3190": ["三義","E177_N2110","7a3f57bfc277c862","tra-sanyi","c67f02398459a6eb",125982],
    "3210": ["泰安","E174_N2102","55956e47610b8d8d","tra-taian","888d5bb20e5cab75",63618],
    "3220": ["后里","E174_N2101","606aa53e8e4b0b8d","tra-houli","56f77b672f06f815",295514],
    "3230": ["豐原","E173_N2096","e11ffaf3af7361d8","tra-fengyuan","ed65d8bc9876be46",365010],
    "3240": ["栗林","E172_N2094","4e77310310b4c0e2","tra-lilin","6e5c51e7168e6913",61592],
    "3250": ["潭子","E171_N2092","c7b23e534d0ee405","tra-tanzi","8e755df52e9a2f2b",86992],
    "3260": ["頭家厝","E171_N2091","fa304e4e4d268d36","tra-toujiacuo","ab636162dbf60b8f",74334],
    "3270": ["松竹","E171_N2089","ff798cb90c6edf01","tra-songzhu","66115672cbf5352e",73464],
    "3280": ["太原","E171_N2088","7f77e6052a6beee7","tra-taiyuan","0e2c3587b81d1140",61454],
    "3290": ["精武","E171_N2087","3b1b10c335f18e20","tra-jingwu","d8456bc6cd23124d",69912],
    "3300": ["臺中","E170_N2086","6a410a9ed82f48f5","tra-taichung-v1","9487233474402d20",800542],
    "3310": ["五權","E168_N2085","8cefc95dd5795da9","tra-wuquan","9d88e20a8f522842",70372],
    "3320": ["大慶","E167_N2084","f3bcea9d0e99fc41","tra-daqing","1fcb62973ed0d5cc",72806],
    "3330": ["烏日","E165_N2083","f2beb99295e386c8","tra-wuri","445f3052690edb8b",63564],
    "3340": ["新烏日・高鐵臺中","E164_N2083","d88b1b16bf938caa","xinwuri-complex-v1","578bd4b455cb2a3d",301420,["bridge-tra","cap-tra","link1-tra","link2-tra","nelink-tra","pillar-tra","south-tra","tower-tra","vault-tra"]],
    "3350": ["成功","E162_N2084","40b5394020681e30","tra-chenggong","a42c5b5e5fcc2668",71472],
    "3360": ["彰化","E158_N2081","e9fc4343a6cb61b9","tra-changhua","fd2e0288b6a95da7",345356],
    "3370": ["花壇","E158_N2076","4907aa81d3015ce9","tra-huatan","dc2e32688fb2b8e8",77172],
    "3380": ["大村車站","E160_N2073","ab2cd2af732d120c","tra-dacun","3149b3e5ec7fa103",50568,["main-over","main-over1"]],
    "3390": ["員林","E161_N2070","d8f27590ffbfe985","tra-yuanlin","4ecc6d935e3279f6",452774],
    "3400": ["永靖車站","E161_N2068","77cb0f4f4e46e54b","tra-yongjing","829958a660a997f8",16970,["bridge-0"]],
    "3410": ["社頭","E161_N2065","1461443e82edcc2e","tra-shetou","552787586f0436d0",100816],
    "3420": ["田中","E162_N2062","a1c1aadd0963afa2","tra-tianzhong","b41f1336517247b6",161306],
    "3430": ["二水","E164_N2058","b5fc835de6d847b6","tra-ershui","e98a20c89d957b3d",162764],
    "3431": ["源泉","E166_N2056","5245c006c335fb74","tra-yuanquan","59d45914f2711ca3",20818],
    "3432": ["濁水","E171_N2059","bdc08cfabe2b2d50","tra-zhuoshui","3702eff530d74371",56752],
    "3434": ["集集","E178_N2059","bfc88b23adc243f9","tra-jiji","ce0d22e5668fb03c",189712],
    "3435": ["水里","E183_N2058","4833466ce59bcc91","tra-shuili","a65fa2a611806dc1",292068],
    "3436": ["車埕","E184_N2059","d9a8a5b0f18a9f75","tra-checheng","cc95c953859ae684",122442],
    "3450": ["林內","E164_N2053","81dd58f03215ad63","tra-linnei","d2efe429c7548196",73298],
    "3460": ["石榴","E161_N2051","b854d95964149317","tra-shiliu","175ef45a70d5db51",62586],
    "3470": ["斗六","E158_N2049","7e83c1dc5a95bc22","tra-douliu","c05a636a47ac1e1f",272496],
    "3480": ["斗南","E153_N2045","73a09cde786b8127","tra-dounan","ceee8cdd0bdaf9ed",82902],
    "3490": ["石龜","E153_N2043","202f411f6aafb1e6","tra-shigui","7ea335524df0ad32",39204],
    "4050": ["大林","E151_N2039","5012668be80dd3fd","tra-dalin","14c0967f910855bf",155388],
    "4060": ["民雄","E149_N2035","4ba0660dded91357","tra-minxiong","996ee1e77b6744be",191628],
    "4070": ["嘉北車站","E151_N2031","ea839cccbfae916a","tra-jiabei","48fb4abfe1046034",43692,["main-over"]],
    "4080": ["嘉義","E150_N2029","f0fc4888dd8e6eb3","tra-chiayi","4411bc6f1f00e2a2",266526],
    "4090": ["水上","E147_N2025","07788f3eb478f03e","tra-shuishang","6ad341e2acf08b63",63468],
    "4100": ["南靖","E146_N2023","c75ba81b3d4f590e","tra-nanjing","849418aeed11b095",69428],
    "4110": ["後壁","E144_N2019","a2e16bb3c29ed764","tra-houbi","3c78ea301939b0e0",199736],
    "4120": ["新營","E141_N2014","2d1c7bd3fdf289b5","tra-xinying","b2d620e568cd8590",364584],
    "4130": ["柳營","E141_N2011","786e76c119af084a","tra-liuying","5a91fa7df6e0d0e8",89694],
    "4140": ["林鳳營","E141_N2008","194569cd1b8bb1e3","tra-linfengying","23e28e8e6ca45ad8",183012],
    "4150": ["隆田","E140_N2004","b1c73954cd911742","tra-longtian","3c987bb87d8b8715",120870],
    "4160": ["拔林","E141_N2002","72b6d51cd6949a27","tra-balin","b55ec6dc5a5b6f5a",57578],
    "4170": ["善化","E139_N1999","ea975f610254cd16","tra-shanhua","b0237c91dc7faa60",89270],
    "4180": ["南科","E139_N1997","aec588d97b3a27a4","tra-nanke","68d642ed88e28d2a",155688],
    "4190": ["新市","E138_N1993","3e85249087b37188","tra-xinshi","97a00fcaf317215c",178306],
    "4200": ["永康","E135_N1991","fd17916497fa5434","tra-yongkang","df61f5ffa003a310",130938],
    "4210": ["大橋","E133_N1989","919fc8bc1dadb8bb","tra-daqiao","5899ac468b81ab4a",77280],
    "4220": ["臺南","E132_N1987","2c03297ce0415dd1","tra-tainan","47818a8d63c1575c",313624,["main","east"],"surface"],
    "4250": ["保安","E133_N1982","7a97a91a90ed390f","tra-baoan","cf5301a23006d645",238536],
    "4260": ["仁德","E134_N1981","817ce12cd950b9a4","tra-rende","aa3cb154259bfcaf",98858],
    "4270": ["中洲","E135_N1979","0983037ceb8c7efe","tra-zhongzhou","2790929e5b73068e",145798],
    "4271": ["長榮大學","E137_N1979","a0cb25d529a387bc","tra-changjung","8b8836d26c4b8894",104544],
    "4272": ["高鐵臺南・沙崙","E138_N1981","637b6d9ec45bbd5c","tainan-hsr-v1","e8f49bae8be6d1fb",101028,["bldg-tra"]],
    "4290": ["大湖","E135_N1977","3c2cee7bfcdc52c1","tra-dahu","407d15decded0fb0",65856],
    "4300": ["路竹","E136_N1975","fc33c72a2195aa18","tra-luzhu","cc3c969ffb4b9889",93600],
    "4310": ["岡山","E139_N1969","9146537846bfa0ea","tra-gangshan","454b47ba65762e01",386416],
    "4320": ["橋頭","E139_N1967","602d55095a8c8d64","tra-qiaotou","7cd42b0dfcb3cfb1",88456],
    "4330": ["楠梓","E141_N1964","d72559fdd18d76f8","tra-nanzi","483143e61ff375ef",117340],
    "4340": ["新左營","E139_N1960","bc2807ae3f2be8a5","zuoying-complex-v1","27bfebfe7e495db3",508548],
    "4450": ["後庄","E146_N1956","2ef4bbd11e569780","tra-houzhuang","e5d90ecc44ee2574",50204],
    "4460": ["九曲堂","E148_N1958","61c814ba91528796","tra-jiuqutang","a5cffbd7f69794b2",170846],
    "4470": ["六塊厝","E152_N1958","1ddf00e0c77290a1","tra-liukuaicuo","f3d7be8ae5979429",75836],
    "5000": ["屏東","E154_N1959","426ea3673d0f301d","tra-pingtung","761ac3250376e031",379844],
    "5010": ["歸來","E155_N1957","0a2c303720b727d4","tra-guilai","3349c0208bddc69d",62934],
    "5020": ["麟洛","E156_N1956","69a3032268ec3118","tra-linluo","0835ceb133e22428",67710],
    "5030": ["西勢","E157_N1954","c13dd8a58d998eb3","tra-xishi","26814c9a1fea6016",78474],
    "5040": ["竹田","E158_N1952","3de77bc5ba02516d","zhutian-old","cceea679449a4551",225380],
    "5050": ["潮州","E158_N1948","ab969cd40e420e8a","tra-chaozhou","efddd72b6030d172",402458],
    "5060": ["崁頂","E156_N1945","23b249dea5db7a7a","tra-kanding","630662e52fe5d488",14330],
    "5070": ["南州","E156_N1943","107cfb64027ec410","tra-nanzhou","1be43da4c5f726f5",100380],
    "5080": ["鎮安","E156_N1940","845b46a95616142f","tra-zhenan","bd522fde66d1dd68",48342],
    "5090": ["林邊","E156_N1938","089eaf1de3d9bb3e","tra-linbian","93a69da369cd91a1",70132],
    "5100": ["佳冬","E158_N1937","1182414181cc093e","tra-jiadong","f4fa8b508c17e0e1",80382],
    "5110": ["東海","E160_N1935","80c8f8d3650c6abd","tra-donghai","227a843f22f0a99d",30816],
    "5120": ["枋寮","E162_N1933","e1f2931da4ae2e36","tra-fangliao","ec85b6c08ffacc02",296584],
    "5130": ["加祿","E165_N1929","b76447dfc2039b77","tra-jialu","704bcd9b9a1925f7",250350],
    "5140": ["內獅","E166_N1927","2cff87ffc739f62b","tra-neishi","0304e8ab2f0d851b",202736],
    "5160": ["枋山","E167_N1924","52a5465cb5e19290","tra-fangshan","6c45924be644a6b3",226002],
    "5170": ["枋野","E172_N1925","56356119c52496e6","tra-fangye","8bacb0eca43ba457",30808],
    "5190": ["大武","E187_N1932","0c7f730821b23318","tra-dawu","192f562d27617323",218838],
    "5200": ["瀧溪","E190_N1941","b07ee6ae8f516601","tra-longxi","def0c0cbfafb9357",142660],
    "5210": ["金崙","E192_N1947","d69a97087247a9ab","tra-jinlun","77c347ed9cb9928b",259442],
    "5220": ["太麻里","E195_N1954","860ab3560f62a215","tra-taimali","9f55e1c86e70ac73",247506],
    "5230": ["知本","E200_N1962","ac68a73d4d81e98a","tra-zhiben","d468990616908ee1",249330],
    "5240": ["康樂","E202_N1967","482f3e21520d59e1","tra-kangle","9b2836c4f4d83242",159586],
    "6000": ["臺東","E205_N1969","e8c145a6bfb58149","taitung-v1","8b1b26ba11fe3ade",463332],
    "6010": ["山里","E206_N1975","573fbb77b00ca10b","tra-shanli","64bf915ae502961f",40944],
    "6020": ["鹿野","E206_N1980","1d05b1052c7516b9","tra-luye","39960f59b1583230",92720],
    "6030": ["瑞源","E208_N1983","b575ae86f00f97c3","tra-ruiyuan","63aa9d94d011ec2f",66300],
    "6040": ["瑞和","E207_N1985","82a155553641cfd2","tra-ruihe","95558f656acdb8ce",53726],
    "6050": ["關山","E208_N1991","6ca805183d24c71f","tra-guanshan","cd186cedcc8accd6",101438],
    "6060": ["海端","E209_N1996","be3980f9c8ab37f4","tra-haiduan","41850a38a2f02df5",54380],
    "6070": ["池上","E212_N1998","1018392b99889886","tra-chishang","fd8e231b482926f4",223672],
    "6080": ["富里","E215_N2003","100d9132a8cbb4e8","tra-fuli","83d28b3a16d20ab4",78444],
    "6090": ["東竹","E217_N2007","73ed683200700b70","tra-dongzhu","4fd8171fea087b30",55656],
    "6100": ["東里","E219_N2011","78535928abe3a9d9","tra-dongli","0fda352e79224e94",81538],
    "6110": ["玉里","E220_N2016","37225dc38879d6e8","tra-yuli","71c608dafc0d9d6d",180764],
    "6120": ["三民","E222_N2024","a26d1853e14aca79","tra-sanmin","414b75c231ccb747",69442],
    "6130": ["瑞穗","E225_N2030","4399a16f271bcf05","tra-ruisui","2030cf0e1f92020f",328310],
    "6140": ["富源","E225_N2037","b8d05c4433567a50","tra-fuyuan","fc2ad3ebc131424b",70880],
    "6150": ["大富","E226_N2040","0f0cba3878e195a4","tra-dafu","2ab90ce30f4dc256",42686],
    "6160": ["光復","E228_N2045","4204cd8d60d4ecbf","tra-guangfu","824c8ef4d63c0113",110606],
    "6170": ["萬榮","E228_N2049","7e142640cee4efe8","tra-wanrong","2980c6e926f27fa2",100674],
    "6180": ["鳳林","E230_N2052","933e6f73c50c8af5","tra-fenglin","333bb589156f094e",172860],
    "6190": ["南平","E231_N2055","fc9bbe662ba165ed","tra-nanping","37c88904acf71370",59052],
    "6210": ["豐田","E234_N2061","f2c49b1182b993e8","tra-fengtian","0cf500da94ef03f6",73044],
    "6220": ["壽豐","E235_N2062","a3e58bb7c75fe116","tra-shoufeng","e71a60e4e3b5cac8",110258],
    "6230": ["平和","E236_N2064","f2663bd064b9f078","tra-pinghe","7a4c2eb4d109feeb",42230],
    "6240": ["志學","E237_N2066","0d5663b3a962eed7","tra-zhixue","f393f5e1295579db",76040],
    "6250": ["吉安","E241_N2071","ab2b6fca1c40e717","tra-jian","7e6320a2d9b4fbe5",69156],
    "7000": ["花蓮","E243_N2073","25829717a1c0977f","hualien-v1","549abea824c0bc6e",707036],
    "7010": ["北埔","E243_N2077","0636f2edd5a40277","tra-beipu","282cdca479c6b65a",90180],
    "7020": ["景美","E243_N2082","46cfef6e71dfe7e3","tra-jingmei","647b8b6f6f51677f",49710],
    "7030": ["新城","E246_N2085","173613c701a80d52","tra-xincheng-taroko","ba0c0302103a65c4",239034],
    "7040": ["崇德","E247_N2089","2440085de49d06b2","tra-chongde","3efb9e7a8caabb61",79414],
    "7050": ["和仁","E251_N2095","75c4f3d5abd946e7","tra-heren","a75bdb2b0e2c489f",57886],
    "7060": ["和平","E255_N2100","3cf3e7f427fa5e75","tra-heping","09f0ac703524bac1",85074],
    "7070": ["漢本","E256_N2103","06b675919f423d48","tra-hanben","d234b75536b43c0a",54464],
    "7080": ["武塔","E256_N2113","043281d8a3c896d7","tra-wuta","c1350e3f6e4105b3",52870],
    "7090": ["南澳","E258_N2114","84149739b6eea1d8","tra-nanao","fb4bc4353570ef2c",196230],
    "7100": ["東澳","E261_N2119","b950c238274bee4b","tra-dongao","b43f1a3489d356c2",266832],
    "7110": ["永樂","E262_N2123","ef103c8e08ce8d31","tra-yongle","f4c664f10472566d",81702],
    "7120": ["蘇澳","E262_N2125","9af783f3af55cbec","tra-suao","cc87cb31c846ca54",129410],
    "7130": ["蘇澳新","E260_N2127","9ea121e730d5c189","tra-suaoxin","99e74f96fc5c6369",484110],
    "7150": ["冬山","E257_N2129","a748e0c391e99f6c","tra-dongshan","a9ba6959486807ec",245400],
    "7160": ["羅東","E256_N2133","6eb7af758aad1ce3","tra-luodong","bea7eb51e0938d54",352996],
    "7180": ["二結","E256_N2135","165b1831c96bf296","tra-erjie","cb705f3967304c05",35926],
    "7190": ["宜蘭","E255_N2139","d3e9a6b4b9048351","tra-yilan","44f41c526e675521",266064],
    "7200": ["四城","E255_N2142","7c16ac28a58eba61","tra-sicheng","7c9d00eee84b0cdf",71514],
    "7210": ["礁溪","E256_N2145","17a1f691e4c5bfba","tra-jiaoxi","870c9abaeb0a3b84",148532],
    "7220": ["頂埔","E259_N2147","a3ceb68fbe4f6fae","tra-dingpu","f92ecae02b6263ff",65084],
    "7230": ["頭城","E260_N2148","c6c130f3baf3b225","tra-toucheng","a8c1226fcc283931",132798],
    "7240": ["外澳","E262_N2150","d5c81559c5b34054","tra-waiao","dab59885154e1e2d",157158],
    "7250": ["龜山","E263_N2152","eda36eed61ad8c7e","tra-guishan","83a4f34a6f2a284f",267454],
    "7260": ["大溪","E265_N2155","c1ca37d57c053cc7","tra-daxi-yilan","a37d2048ca067443",188158],
    "7270": ["大里","E268_N2158","8b7be958c6e344e6","tra-dali","83e075a8026d61ff",395908],
    "7280": ["石城","E269_N2159","251b93de65686515","tra-shicheng","1173de578a2089bf",265188],
    "7290": ["福隆","E269_N2162","5736852bf9ccf975","tra-fulong","017e723724fdd21a",331400],
    "7300": ["貢寮","E266_N2162","a2080cd82763a5df","tra-gongliao","e50ddb26b394d195",75216],
    "7310": ["雙溪","E263_N2164","699095c0604c9436","tra-shuangxi","99ef630420dde75d",81528],
    "7320": ["牡丹","E262_N2166","609daa2aa763cfc1","tra-mudan","b05a9037e56280fd",45066],
    "7330": ["三貂嶺","E260_N2166","5521b4b223d8308e","tra-sandiaoling","55c0e27676a8318a",54478],
    "7331": ["大華","E258_N2165","70e060551cbdfd05","tra-dahua","e6a299caa477055a",92724],
    "7332": ["十分","E256_N2164","f7280c3d7bb6c745","tra-shifen","6d971c886937475d",196884],
    "7334": ["嶺腳","E254_N2163","72cef0a7bcb4056d","tra-lingjiao","d3ecc402a2db268e",95620],
    "7335": ["平溪","E253_N2163","c2fb11797d336ca2","tra-pingxi","2a809a6f765ba0e5",285426],
    "7336": ["菁桐站與選洗煤場","E252_N2162","8d772429f18fe28e","jingtong-coal","8adf47fa53f36a1a",25874,["station"]],
    "7350": ["猴硐","E260_N2168","e5e46f01b174bbfc","tra-houtong","f7daaa62a148b0e3",224776],
    "7360": ["瑞芳","E258_N2170","12cb2876b637bb5d","tra-ruifang","0d7091aacbee1fa2",242658],
    "7361": ["海科館","E258_N2172","391f26c792ae9e8d","tra-haikeguan","8cf451f8d8a1312f",22980],
    "7380": ["四腳亭","E255_N2169","6cf435a5808c9235","tra-sijiaoting","7cdf471dd9ef67e1",103770],
    "7390": ["暖暖","E253_N2169","e5d60119c9f5da0c","tra-nuannuan","789df7d376e6d0bc",19430],
    "afr/360": ["嘉義車站","E150_N2029","f0fc4888dd8e6eb3","tra-chiayi","4411bc6f1f00e2a2",266526,["main"]],
    "afr/370": ["奮起湖車站站房","E170_N2031","cb8c3f9b569b7c9d","fenqihu-station-hall","c93b26503fe42b1f",9208,["station"]],
    "afr/377": ["神木車站","E179_N2032","29f729c5388e159c","island-afr_sched-afr_main16","b8eed495f9ce3cda",6432,["house"]],
    "afr/378": ["阿里山車站","E179_N2031","88fda375b065e31a","alishan-station","aa6118c5f6203d4b",44376,["station"]],
    "thsr/1030": ["高鐵新竹・六家","E198_N2144","19b130e9c8b44088","hsinchu-hsr-v1","da7726ddf5f3b9b0",129248,["body-hsr","wingE-hsr","wingW-hsr"]],
    "thsr/1035": ["高鐵苗栗站","E181_N2126","a2f5bfb5e6ca0cae","miaoli-hsr-v1","32a30ec31f697487",89992,["annexW-hsr","body-hsr","bus-hsr","forecourt-hsr","walk-hsr","wingN-hsr","wingS-hsr"]],
    "thsr/1040": ["新烏日・高鐵臺中","E164_N2083","d88b1b16bf938caa","xinwuri-complex-v1","578bd4b455cb2a3d",301420,["body-hsr","wbldg-hsr","wbldgS-hsr"]],
    "thsr/1043": ["高鐵彰化站","E161_N2063","8d619fad201add46","changhua-hsr-v1","f61677fd20c69e69",84100,["conn-hsr","hall-hsr"]],
    "thsr/1047": ["高鐵雲林站","E148_N2051","04f67f3756b3c432","yunlin-hsr-v1","b004b7111036c60f",107388,["busN-hsr","hall-hsr","hall2-hsr","hall3-hsr","porchS-hsr","west-hsr"]],
    "thsr/1050": ["高鐵嘉義站","E141_N2027","203fcc9cf753f12c","chiayi-hsr-v1","c7320ed901f19781",176544,["carE-hsr","hall-hsr","link-hsr","midE-hsr","midW-hsr","walkW-hsr"]],
    "thsr/1060": ["高鐵臺南・沙崙","E138_N1981","637b6d9ec45bbd5c","tainan-hsr-v1","e8f49bae8be6d1fb",101028,["hall-hsr","link-hsr"]],
    "thsr/1070": ["新左營車站","E139_N1960","bc2807ae3f2be8a5","zuoying-complex-v1","27bfebfe7e495db3",508548,["concourse","main","thsr"]]
  };
  // 同一站除了本體（main）以外的部分：後站、旁棟、跨站大廳、天橋。各自是一個模型，用自己的地面高。
  // 天橋已經由 branch.js 照實景另外畫的站，這裡不列，免得疊兩座。
  const more = {
    "0930": ["east"],
    "1040": ["main-1","main-over"],
    "1070": ["main-1","main-over"],
    "1080": ["concourse-over","north"],
    "1100": ["annex","bridge-0","gap","rear"],
    "1150": ["main-3"],
    "1160": ["bridge-0","main-1"],
    "1194": ["body-hsr","wingE-hsr","wingW-hsr"],
    "1203": ["bridge-0"],
    "1206": ["oldtrack"],
    "1210": ["bridge-0"],
    "1220": ["main-2"],
    "1250": ["bridge-over","east"],
    "2110": ["shed","signpole"],
    "2120": ["annex"],
    "2230": ["back","front","tall-over"],
    "3150": ["rear","roof","walkway"],
    "3220": ["rear"],
    "3230": ["main-deck"],
    "3300": ["main-deck","old"],
    "3340": ["body-hsr","wbldg-hsr","wbldgS-hsr","roof-mrt"],
    "3390": ["main-deck"],
    "3420": ["cross-over","east","north","south"],
    "3430": ["annex","bridge-0","fbtower"],
    "3470": ["concourse-over","rear","roof"],
    "3480": ["main-1","main-2","old"],
    "4050": ["main-1"],
    "4060": ["rear"],
    "4080": ["bridge-0","bridge-1","plaza-canopy","tower-e"],
    "4120": ["bridge-0","rear"],
    "4160": ["bridge-0"],
    "4170": ["bridge-0"],
    "4180": ["west"],
    "4190": ["main-over"],
    "4270": ["bridge-0"],
    "4272": ["hall-hsr","link-hsr"],
    "4310": ["bridge-0","east-gate","walkway"],
    "4330": ["main-over"],
    "4340": ["concourse","thsr","thsr-bed"],
    "4450": ["wing"],
    "5000": ["main-deck"],
    "5040": ["hall","library","stairs-east","stairs-west"],
    "5050": ["main-deck"],
    "5130": ["elevator"],
    "5140": ["annex","bridge-0"],
    "5210": ["canopy"],
    "6000": ["canopy","link"],
    "6020": ["main-over"],
    "6030": ["bridge-0"],
    "6050": ["main-over"],
    "6130": ["west"],
    "7000": ["concourse-over","hall","old","rear","umbrella"],
    "7030": ["main-over"],
    "7110": ["bridge-0"],
    "7130": ["bridge-over","east"],
    "7150": ["viaduct-0","viaduct-1"],
    "7160": ["main-1","main-over","main-over1","main-over2"],
    "7190": ["bridge-0","rear"],
    "7240": ["banyan","bridge-nw","stair"],
    "7250": ["bridge-0"],
    "7280": ["terrace"],
    "7300": ["annex"],
    "7332": ["entrance"],
    "7334": ["shelter"],
    "7336": ["coal","museum"],
    "7350": ["cathead"],
    "7360": ["rear"]
  };
  // 車窗頁的月台比地圖寬，這幾座電梯塔照原位會站在鐵軌上：[東, 北, 往東幾公尺, 往北幾公尺, 幾公尺內（3.4）]，挪回月台中間
  const nudge = {
    "4050": [[194466.2,2610940.1,-3.62,3.3,60]],   // 後站整棟讓出第三月台
    "4120": [[180790.4,2578370.6,2.26,-1.29],[180781.4,2578381.4,3.13,-1.78],[180818.8,2578351.9],[180812.9,2578344.3,3.64,-2.1,15]],   // 後站壓到最外側那一股，往外挪；電梯塔不動
    "4270": [[173319.4,2533902.5,.34,.08],[173306.7,2533899.3,.34,.08]],
    "7190": [[326690,2738780.5,-3.96,1.39],[326676.4,2738785.1,-2.17,.76]]
  };
  const byName = new Map(Object.entries(sites).filter(([k])=>!k.includes('/')).map(([k,s]) => [s[0].replaceAll('台','臺'), k]));
  const base = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname)
    ? '/__landscape_tiles/' : 'https://tiles.railisland.tw/';
  const cache = new Map();
  function lifted(id,z) {
    // 跨線站房的橋面原依地景鐵路定高。列車軌頂較高時保留柱腳，將跨線部分抬到架線上方。
    const lift = (base,deck,h) => z + h*Math.max(0,Math.min(1,(z-base)/(deck-base)));
    if (id==='tra-baifu') return lift(23.2,28.5,4.5);
    if (id==='tra-zhuzhong') return lift(80.2,85,2.8);
    if (id==='xinwuri-complex-v1') return lift(30.2,35,3.5);
    return z;
  }
  // 菁桐木造站房：山牆與簷板是米白木料、柱與門框深褐，只有牆腳一圈是紅的。
  function tint(id,part,h) {
    if (id!=='jingtong-coal') return part.color;
    if (part.name==='brick') return [.171,.034,.028];
    return part.name!=='maroon' ? part.color : h>2.9 ? [.52,.48,.40] : [.105,.055,.038];
  }
  async function load([,tile,rev,id,version,size,components],system,extras=[],moves=[]) {
    const controller = new AbortController();
    const request = async (file, v) => {
      const r = await fetch(base + tile + '/' + file + '?v=' + v, {signal:controller.signal});
      if (!r.ok) throw Error(id + ' ' + r.status);
      return r;
    };
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const file = 'station-' + id + '.near.bin';
      const [list,buf,{decodeStation}] = await Promise.all([
        request('stations.json',rev).then(r=>r.json()),
        request(file,version).then(r=>r.arrayBuffer()),
        import('../../landscape-web/engine/shared/station.mjs')
      ]);
      const st = list.find(p => p.id === id), lod = st?.lods?.near;
      if (!lod || lod.file !== file || buf.byteLength !== size) throw Error('站房資料版本不符 ' + id);
      const {pos,index} = decodeStation(buf,lod);
      const [east,north] = tile.slice(1).split('_N').map(k=>Number(k)*1280);
      const cut = (names,part) => {
        const groups = lod.drawGroups.filter(p => names.includes(p.component));
        const n = groups.reduce((sum,p)=>sum+p.count,0);
        if (!n) return null;
        let low = Infinity;
        const ix = new (lod.vertexCount>65535 ? Uint32Array : Uint16Array)(n);
        const xyz = [], colors = [];
        let at = 0;
        const map = new Uint32Array(lod.vertexCount);
        for (const g of groups) {
          for (let i=g.start; i<g.start+g.count; i++) {
            const v=index[i];
            if (!(v < map.length)) throw Error('超出站房頂點範圍 ' + id);
            if (!map[v]) {
              const z = components && system === 'tra' ? lifted(id,pos[3*v+2]) : pos[3*v+2];
              low = Math.min(low,z);
              const x = pos[3*v], y = pos[3*v+1], go = part && moves.find(([e,n,,,far]) => Math.hypot(east+x-e,north+y-n) < (far || 3.4));
              xyz.push(x+(go?.[2] || 0),y+(go?.[3] || 0),z);
              colors.push(...tint(id,g,z-(st.components[g.component]?.ground ?? 0)));
              map[v]=xyz.length/3;
            }
            ix[at++]=map[v]-1;
          }
        }
        const ground = part || !components ? st.components[names[0]].ground ?? low : low;
        return {id,part,stationType:st.stationType,ground,east,north,
          position:new Float32Array(xyz),color:new Float32Array(colors),index:ix};
      };
      return [cut(components || ['main']), ...extras.map(c => cut([c],c))].filter(Boolean);
    } finally {
      clearTimeout(timer);
    }
  }
  window.rideStationHall = (code,name,line='tra-') => {
    const system = line.split('-')[0];
    let site = system === 'tra' ? code : system+'/'+code;
    if (!Object.hasOwn(sites,site)) site = system==='tra' && byName.get(String(name).replaceAll('台','臺'));
    if (!site) return null;
    const s = sites[site];
    const key = system+'/'+s[3];
    if (!cache.has(key)) {
      if (cache.size >= 4) cache.delete(cache.keys().next().value);
      const task = load(s,system,more[site],nudge[site]).catch(err => {
        if (cache.get(key) === task) cache.delete(key);
        throw err;
      });
      cache.set(key, task);
    }
    return cache.get(key);
  };
  // 地圖的站房以 TM2 定位，月台與股道則沿用列車本身的幾何。
  window.mountRideStationHalls = (scene, trip, owner, frame, lateralOf) => {
    const load = globalThis.rideStationHall;
    if (!load || !/^(tra|afr|thsr)-/.test(trip.id) || trip.hall1221) return;
    const state = trip.hall1221 = {pending:0, models:[], errors:[]};
    const [east,north] = trip.position(0);
    const feet = [], previous = trip.hotelFoot;
    let terrain;
    trip.hotelFoot = function(height) {
      previous?.call(this,height);
      if (state.pending) terrain = height;
      for (const fit of feet) fit(height);
    };
    for (const [station,s] of [[trip.a,0],[trip.b,trip.length]]) {
      const request = load(station.code, station.name, trip.id);
      if (!request) continue;
      state.pending++;
      const engine = trip.id.startsWith("tra-") ? import("./runtime/three.js") : import("../all/runtime/three.js");
      Promise.all([request, engine]).then(([models, T]) => { let move; for (const model of models) {
        if (model.part && state.seat) continue;   // 月台視角照本站平面另外畫天橋與後站（seat.js）
        const {position:src, color, ground} = model;
        let p = src, index = model.index;
        // 月台照實際寬度畫之後，牆會壓進月台的站房整棟挪開（branch.js 的 hall），只挪這個場景。
        const site = trip.id.startsWith("tra-") ? window.RideBranch?.SITES[station.code] : null;
        const way = (site?.at[2] || 0)*Math.PI/180, sn = Math.sin(way), cs = Math.cos(way);
        // 挪開的是本體那一側；在軌道另一邊的後站不跟著走，才不會反而靠過來
        const flank = m => { let n = 0; for (let i=0; i<m.position.length; i+=3) n += (m.east+m.position[i]-site.at[0])*cs-(m.north+m.position[i+1]-site.at[1])*sn; return Math.sign(n); };
        const [out = 0, on = 0, back] = site?.hall && (!model.part || flank(model) === flank(models[0])) ? [site.hall].flat() : [];
        // 整塊封死、跟實景不合的部分不畫（branch.js 的 drop）
        if (site?.drop) {
          const bad = i => { const e = model.east+src[3*i]-site.at[0], n = model.north+src[3*i+1]-site.at[1], m = e*sn+n*cs, r = e*cs-n*sn, y = src[3*i+2]-ground; return site.drop.findIndex(([a,b,c,d,lo,hi]) => m>a && m<b && r>c && r<d && y>lo && y<hi); };
          index = Array.from(index).filter((v,k,all) => { const j = k-k%3, q = bad(all[j]); return q<0 || bad(all[j+1])!==q || bad(all[j+2])!==q; });
        }
        const ox = model.east-east+out*cs+on*sn, oz = north-model.north+out*sn-on*cs;
        if (back) {   // 轉半圈：站房在軌道另一側
          const mid = k => { let a=Infinity, b=-Infinity; for (let i=k; i<src.length; i+=3) { a=Math.min(a,src[i]); b=Math.max(b,src[i]); } return a+b; };
          const X = mid(0), Y = mid(1);
          p = src.map((v,i) => i%3===0 ? X-v : i%3===1 ? Y-v : v);
        }
        const center = frame(trip,s);
        // 冬山、汐止的站房位於高架軌道下方，僅收低垂直比例讓簷口止於梁底。
        const topLimit = !model.part && ({"7150":6.52,"0960":6.14})[station.code];
        const pos = new Array(p.length), col = Array.from(color), idx = Array.from(index);
        let top = -Infinity, bottom = Infinity;
        for (let i=2; i<p.length; i+=3) {
          top = Math.max(top,p[i]);
          bottom = Math.min(bottom,p[i]);
        }
        const scale = topLimit ? Math.min(1,topLimit/(top-ground)) : 1;
        // 整塊懸在軌道上方的屋頂、橋面：底部收到電車線以上，也沒有牆腳可以補（補下去會變成擋住軌道的牆）
        // 新左營往南下坡，北端軌面比站中心高 0.8 公尺；大廳有電扶梯伸到月台，最低點不算懸空
        const slope = station.code === "4340" && model.part === "concourse";
        // 高架站跟軌道同一層的部分連地板都在裡面，底部比軌面低，照原本的高度
        const hung = model.part && (slope || bottom > Math.max(models[0].ground+2.5, trip.at(s).y+1)), clear = hung ? trip.at(s).y+(slope ? 6.9 : 6.1) : -Infinity;
        let lo = Infinity, hi = -Infinity, left = Infinity, right = -Infinity;
        for (let i=0; i<p.length; i+=3) {
          const x = pos[i] = ox+p[i], z = pos[i+2] = oz-p[i+1];
          pos[i+1] = Math.max(ground+(p[i+2]-ground)*scale, clear);
          const u = (center.x-x)*center.sn+(center.z-z)*center.cs, v = lateralOf(center,x,z);
          lo = Math.min(lo,u); hi = Math.max(hi,u);
          left = Math.min(left,v); right = Math.max(right,v);
        }
        // 示意延伸的盡頭式月台不可通過站房。蘇澳站房在軌道旁，六家與沙崙則橫跨端部。
        // 依站房實際外框讓出空間，僅挪動此場景實例，避免改到共用的地圖模型。
        if ((s && trip.terminalEnd1221 != null) || (!s && trip.terminalStart1221 != null)) {
          const beside = station.code === "7120";
          // 同一站的其他建築跟著本體一起挪，彼此的位置不變
          const [du,dv] = move ||= [beside ? 0 : s ? Math.max(0, trip.terminalEnd1221 + 4 - s - lo) : Math.min(0, trip.terminalStart1221 - 4 - hi), beside ? Math.min(0, -5.5 - right) : 0];
          for (let i = 0; i < pos.length; i += 3) {
            pos[i] += dv * center.cs - du * center.sn;
            pos[i + 2] -= dv * center.sn + du * center.cs;
          }
          lo += du; hi += du; left += dv; right += dv;
        }
        // 只沿原模型接地的牆腳補立面，陰影與臺階仍取模型的輪廓。
        const seen = new Set(), foot = pos.length/3;
        const edge = (i,j) => {
          const x=pos[i], y=pos[i+1], z=pos[i+2];
          const dx=pos[j]-x, dy=pos[j+1]-y, dz=pos[j+2]-z;
          const length = Math.hypot(dx,dz);
          if (length<.08) return;
          const a=x+","+z, b=pos[j]+","+pos[j+2], key=a<b?a+"/"+b:b+"/"+a;
          if (seen.has(key)) return;
          seen.add(key);
          const n=Math.ceil(length/2.5);
          for (let u=0; u<=n; u++) {
            const t=u/n, v=pos.length/3, h=y+t*dy;
            pos.push(x+dx*t,h,z+dz*t,x+dx*t,h-.25,z+dz*t);
            col.push(.23,.21,.19,.13,.12,.11);
            if (u) idx.push(v-2,v-1,v,v,v-1,v+1);
          }
        };
        for (let j=0; j<index.length && !hung; j+=3) {
          const a=index[j]*3, b=index[j+1]*3, c=index[j+2]*3;
          const A=p[a+2]<bottom+.16, D=p[b+2]<bottom+.16, C=p[c+2]<bottom+.16;
          if (A&&D&&!C) edge(a,b);
          if (D&&C&&!A) edge(b,c);
          if (C&&A&&!D) edge(c,a);
        }
        const mat = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
        const geometry = new T.BufferGeometry();
        geometry.setAttribute("position",new T.Float32BufferAttribute(pos,3));
        geometry.setAttribute("color",new T.Float32BufferAttribute(col,3));
        geometry.setIndex(idx);
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        const mesh = new T.Mesh(geometry,mat);
        mesh.receiveShadow = true;
        mesh.name = "stationHall";
        scene.add(mesh);
        if (owner.cur === trip) owner.meshes.push(mesh);
        mesh.userData.stationCode = station.code;
        mesh.userData.stationPart = model.part;
        const result = {code:station.code,id:model.id,part:model.part,base:ground,scale,top,lo,hi,left,right,foot,triangles:index.length/3};
        state.models.push(result);
        const fit = height => {
          const a=mesh.geometry.attributes.position;
          let touched=0, drop=0;
          for (let i=foot+1; i<a.count; i+=2) {
            const h=height(east+a.getX(i),north-a.getZ(i));
            if (!Number.isFinite(h)||h===.8) continue;
            const y=a.getY(i-1), target=Math.min(y-.04,h-.32);
            a.setY(i,target);
            drop=Math.max(drop,y-target);
            touched++;
          }
          if (touched) {
            result.feet=touched; result.drop=drop;
            a.needsUpdate=true;
            mesh.geometry.computeBoundingSphere();
          }
        };
        feet.push(fit);
        if (terrain) fit(terrain);
      } }).catch(err => state.errors.push(station.code+" "+err.message)).finally(()=>{
        if (--state.pending === 0) terrain = null;
      });
    }
  };
})();
