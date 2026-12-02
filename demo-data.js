(function () {
  "use strict";

  const accounts = [
    { id: "FD001", employeeNumber: "Demo0001", name: "示範家庭 01", code: "FD27-K7H3MT9Q", role: "family" },
    { id: "FD002", employeeNumber: "Demo0002", name: "示範家庭 02", code: "FD27-R4Z8GW6N", role: "family" },
    { id: "FD003", employeeNumber: "Demo0003", name: "示範家庭 03", code: "FD27-N8H5TC6W", role: "family" }
  ];
  const staffAccounts = [
    { id: "STAFF001", employeeNumber: "Staff0001", name: "示範活動報到人員", role: "event-staff" },
    { id: "VENDOR001", employeeNumber: "Vendor0001", name: "示範攤位人員", role: "vendor", category: "風土博覽會" },
    { id: "MEAL001", employeeNumber: "Meal0001", name: "示範領餐人員", role: "meal-staff",
      canImportMealRoster: true },
    { id: "SNACK001", employeeNumber: "Snack0001", name: "地瓜球攤", role: "voucher-vendor" },
    { id: "DRINK001", employeeNumber: "Drink0001", name: "冬瓜茶攤", role: "voucher-vendor" }
  ];
  // 預置報名與領餐紀錄，方便從不同角色演練同一組家庭 QR Code。
  const bookings = [
    { accountId: "FD001", sessionId: "expo-wood", seats: 2, freeSeats: 1, paidSeats: 1, fee: null, checkedIn: 0 },
    { accountId: "FD002", sessionId: "culture-amulet", seats: 1, freeSeats: 1, paidSeats: 0, fee: null, checkedIn: 0 }
  ];
  const mealPortions = { Demo0001: 3, Demo0002: 2, Demo0003: 4 };
  const mealPickups = [
    { accountId: "FD002", portions: 2, staffId: "MEAL001", confirmedAt: "2027-01-23T12:05:00+08:00" }
  ];

  const catalogVersion = 7;

  // 執行計劃第 26 頁。只列目前有攤位與容量明細的場次。
  const expo = { category: "風土博覽會", location: "體育館・風土博覽會" };
  const expoRounds = [
    ["09:30", "10:30", [
      ["wood", "木雕吊飾手作", "看看不同的木紋怎麼搭配吊飾造型，從一件小吊飾認識木作工藝。"],
      ["threading", "挽面美容", "從日常美容認識挽面，看看這門台灣傳統手藝怎麼用。"]
    ]],
    ["10:30", "11:30", [
      ["dough", "捏麵人手作", "把麵團捏成不同造型，動手試試傳統捏麵人的手藝。"],
      ["incense", "線香手作", "看看一支線香是怎麼做的，認識台灣的用香文化。"]
    ]],
    ["11:30", "12:30", [
      ["seal", "篆刻體驗", "把字排進一方小小的印章，試試怎麼構圖、怎麼刻。"],
      ["top", "陀螺彩繪", "替傳統童玩陀螺上色，用你喜歡的圖案做出自己的風格。"]
    ]],
    ["12:30", "13:30", [
      ["plant", "新春植栽手作", "搭配植物，做一件帶有年味的植栽作品。"],
      ["paper", "新春剪紙", "摺一摺、剪一剪，把年節圖案做成新春剪紙。"]
    ]],
    ["13:30", "14:30", [
      ["rush", "藺草編織", "認識藺草的質地，動手試試台灣的藺草編織。"],
      ["tile", "彩繪花磚", "看看台灣花磚的圖樣和配色，再動手試試花磚彩繪。"]
    ]]
  ];
  const expoSessions = expoRounds.flatMap(([start, end, activities]) => activities.map(([key, name, description]) => ({
    ...expo, id: "expo-" + key, name, description, start, end, capacity: 10
  })));
  const expoPaidStall = {
    ...expo, id: "expo-paid-stall", name: "職人手作自費體驗", paidOnly: true,
    start: "09:30", end: "14:30", capacity: 40,
    description: "攤名、費用及實際開放時間待公布。Demo 暫用風土博覽會的開放時段。"
  };

  // 執行計劃第 28 頁。
  const salonSessions = [
    ["ocean", "海洋永續教育", "09:30", "10:30", "從海洋與漁業認識台灣的海洋資源，以及日常飲食和海洋永續的關係。"],
    ["tea", "茶鄉永續教育", "11:00", "12:00", "從台灣茶鄉的產地與生活，認識茶文化和地方產業的永續課題。"],
    ["forest", "森林永續教育", "12:30", "13:30", "以森林資源與循環利用為主題，認識林業如何連結日常生活。"],
    ["agriculture", "農業永續教育", "13:30", "14:30", "從耕作與食材產地了解台灣農業，以及地方農產如何走進日常餐桌。"]
  ].map(([key, name, start, end, description]) => ({
    id: "salon-" + key, name, description, start, end, category: "創生俱樂部", location: "小劇場・創生俱樂部",
    capacity: 50
  }));

  // 執行計劃第 31 頁只列各項總名額。Demo 按活動開放時段計入總名額，擲筊維持現場體驗。
  const culture = {
    category: "新春文化體驗區", location: "中庭草地區", start: "09:30", end: "14:30"
  };
  const cultureSessions = [
    ["red-envelope", "紅包袋絹印", 60, "把年節圖樣印上紅包袋，帶一份親手做的新年祝福回家。"],
    ["amulet", "祈福御守", 50, "做一個帶著春節祝福的風鈴御守。"],
    ["clay-magnet", "年味黏土磁鐵", 60, "用黏土捏出春聯、元寶等新春造型，做成有年味的磁鐵。"],
    ["riddles", "猜燈謎", 60, "和家人一起讀線索、猜燈謎。"]
  ].map(([key, name, capacity, description]) => ({
    ...culture, id: "culture-" + key, name, capacity,
    description: description + "活動期間每小時開放，請依現場安排參加。"
  }));

  // 執行計劃第 33、34 頁。各時段共用單場容量，單人自費金額待公告。
  const recurringGroups = [
    {
      category: "食農體驗區", location: "中學棟一樓・烹飪教室",
      description: "講師為禾乃川國產豆製所。",
      courses: [
        ["tofu", "手作豆腐體驗", 40, "用台灣食材親手做豆腐，看看黃豆怎麼變成餐桌上的豆製品。"],
        ["pickled-cabbage", "釀漬酸白菜", 30, "動手做酸白菜，認識發酵怎麼改變蔬菜的味道。"]
      ]
    },
    {
      category: "身心紓壓區", location: "藝文館一、二樓・舞蹈教室",
      courses: [
        ["yoga", "靜心瑜珈", 20, "跟著引導練習靜心瑜珈，在活動中留一段時間伸展與放鬆。"],
        ["singing-bowl", "頌缽音療", 25, "在引導下聆聽頌缽的聲音與共鳴，感受安靜的片刻。"]
      ]
    }
  ];
  const recurringTimes = [["09:30", "10:30"], ["11:00", "12:00"], ["12:30", "13:30"], ["13:30", "14:30"]];
  const recurringSessions = recurringGroups.flatMap(group => group.courses.flatMap(([key, name, capacity, description]) =>
    recurringTimes.map(([start, end]) => ({
      id: key + "-" + start.replace(":", ""), name, capacity, start, end,
      category: group.category, location: group.location, description: [description, group.description].filter(Boolean).join(" ")
    }))
  ));

  const sessionDocument = {
    version: 1, sessions: [...expoSessions, expoPaidStall, ...salonSessions, ...recurringSessions, ...cultureSessions]
  };

  // 執行計劃第 1、13、31 頁。舞台演出順序依主辦確認。
  const stage = { group: "聚", location: "體育館・主舞台" };
  const schedule = [
    { ...stage, name: "開幕活動", start: "09:00", end: "09:30" },
    { ...stage, name: "主舞台表演", start: "09:30", end: "10:00" },
    { ...stage, name: "主舞台表演", start: "10:30", end: "11:00" },
    { ...stage, name: "主舞台表演", start: "11:30", end: "12:10" },
    { ...stage, name: "主舞台表演", start: "12:30", end: "13:30" },
    { ...stage, name: "主舞台表演", start: "14:00", end: "14:30" },
    { ...stage, name: "閉幕活動", start: "14:30", end: "15:00" },
    { name: "風味聚落區", group: "逛", start: "09:30", end: "14:30", location: "中庭籃球場" },
    {
      ...culture, name: "新春文化體驗區", group: "體驗",
      note: "每小時開放\n紅包袋絹印 60 名\n祈福御守 50 名\n年味黏土磁鐵 60 名\n猜燈謎 60 名\n擲筊不限名額\n依現場安排參加"
    }
  ];

  window.FamilyDayDemo = { accounts, staffAccounts, bookings, mealPortions, mealPickups, catalogVersion, sessionDocument, schedule };
})();
