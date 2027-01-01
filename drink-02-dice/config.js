// 改完以 UTF-8 存檔，再重新載入 index.html。時間用毫秒，尺寸用像素。
window.GAME_CONFIG = {
  colors: {                                // 介面色票，圖檔配色可另外更換
    primary: "#FF828C",                    // 主色、選中顆數、開關與邊框
    primaryLight: "#FF9AA2",               // 粉紅按鈕漸層頂部
    primaryDeep: "#E25A68",                // 主按鈕漸層底部
    onPrimary: "#3A1218",                  // 粉紅按鈕上的深色文字
    background: "#120814",                 // 遊戲底色與瀏覽器主題色
    surface: "#3A242C",                    // 按鈕與骰盤漸層頂部
    well: "#1C1014",                       // 骰盤漸層底部與桌機框
    control: "#24151B",                    // 分段按鈕、次按鈕底部與開關列
    modal: "#2A1A20",                      // 規則彈窗底色
    ink: "#FFF8F6",                        // 主要文字
    muted: "#D2BCBF",                      // 提示與統計標籤
    amber: "#F0B45A",                      // 萬能統計框與備援骰子金框
    gold: "#FFD89A",                       // 骰盤標籤、萬能統計數字與焦點框
    outside: "#0D070A",                    // 桌機框外底色
    die: "#FFE6F2",                        // 備援骰面底色
    dieEdge: "#D7C2B8",                    // 骰子底邊
    pip: "#38132B",                        // 備援骰子圓點
    cupLeft: "#391134",                    // 備援杯身左側
    cupLight: "#A24072",                   // 備援杯身亮部
    cupRight: "#270B2B",                   // 備援杯身右側
    lidTop: "#FFB3C8",                     // 備援杯蓋上緣
    lidBottom: "#902254"                   // 備援杯蓋下緣
  },

  min: 3,                                  // 最少顆數
  max: 6,                                  // 最多顆數
  defaultCount: 5,                         // 尚未儲存偏好時的顆數
  shakeMs: 780,                            // 搖骰到自動蓋回的時間
  shakeThreshold: 17,                      // 加速度向量變化門檻，越高越難觸發
  shakeCooldownMs: 900,                    // 兩次感應搖骰間的冷卻時間
  wildDefault: true,                       // 初次使用是否開啟 1 點萬能
  soundDefault: true,                      // 初次使用是否開啟音效
  dieSize: {                               // 每顆骰面的邊長，窄螢幕會等比縮小
    six: 48,                               // 6 顆以上
    five: 54,                              // 5 顆
    other: 62                              // 其餘顆數
  },

  assets: {                                // 所有圖檔都以 index.html 所在位置為準
    bg: "assets/neon-bg.webp",                   // 遊戲背景
    cup: "assets/dice-cup.svg",            // 整盅圖，將下面兩個分件路徑都留空時使用
    cupBody: "assets/dice-cup-body.svg?v=20270101e",   // 杯身，預設使用分件
    cupLid: "assets/dice-cup-lid.svg?v=20270101d",     // 可掀開的杯蓋
    dice1: "assets/dice-1.svg?v=20270101d",            // 1 點骰面
    dice2: "assets/dice-2.svg?v=20270101d",            // 2 點骰面
    dice3: "assets/dice-3.svg?v=20270101d",            // 3 點骰面
    dice4: "assets/dice-4.svg?v=20270101d",            // 4 點骰面
    dice5: "assets/dice-5.svg?v=20270101d",            // 5 點骰面
    dice6: "assets/dice-6.svg?v=20270101d",            // 6 點骰面
    wildBadge: "", // 1 點萬能外框，留空改用色票金框
    favicon: "assets/favicon.svg"          // 瀏覽器分頁小圖示
  }
};
