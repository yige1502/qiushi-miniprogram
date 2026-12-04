(() => {
"use strict";

const fragments = [
  { tag: "校园一瞥", scene: "lake", text: "启真湖的风，把教学楼的影子吹得轻轻晃动。有人抱着书走过，也有人只是停下来看了一会儿水。", location: "紫金港 · 启真湖" },
  { tag: "想象一刻", scene: "library", text: "图书馆里很安静。翻书的声音、笔尖划过纸面的声音，都在陪一个人把问题想明白。", location: "浙大的一天 · 一个普通午后" },
  { tag: "校园一瞥", scene: "tower", text: "之江校区的红砖楼藏在绿荫里。走到高处，江面和天空一起亮起来。", location: "之江 · 红砖楼与钟楼" },
  { tag: "求是小事", scene: "books", text: "“求是”不只是两个字。它也是遇到问题时，愿意多问一句：“真的是这样吗？”", location: "校训 · 求是创新" },
  { tag: "妈妈的纸条", scene: "letter", text: "“你不用一下子成为很厉害的人。今天比昨天多懂一点，就很好。”", location: "妈妈悄悄放进来的一句话" },
  { tag: "校园想象", scene: "global", text: "一次小组讨论里，可能会听见不同的口音。世界有时就从一张课桌开始变大。", location: "海宁 · 国际校区" },
  { tag: "校园一瞥", scene: "sea", text: "舟山校区的风带着海的气息。关于潮汐、船舶和深海的问题，在这里有了具体的方向。", location: "舟山 · 向海而生" },
  { tag: "想象一刻", scene: "forest", text: "玉泉的树荫把夏天挡在外面。实验没出结果的时候，就先到楼下走一小圈。", location: "玉泉 · 一个普通午后" },
];

const campuses = [
  { id: "zijingang", name: "紫金港", city: "杭州 · 主校区", scene: "lake", life: "如果在这里读书，你可能会在启真湖边绕一小段路，看水面把教学楼的灯一盏盏收进去。", detail: "独属于这里的记忆：启真湖的水面与晚风", question: "你猜，清晨和夜晚，哪一个时刻的湖面更安静？", response: "今天的你，知道这里有一片湖。\n以后的某个傍晚，也许你会想起今天。" },
  { id: "yuquan", name: "玉泉", city: "杭州 · 老和山下", scene: "forest", life: "如果在这里读书，你可能会穿过树荫去上课，抬头是山，转身又是一栋藏着好奇心的楼。", detail: "独属于这里的记忆：老和山下的浓郁绿意", question: "你猜，山里的清晨能听见几种鸟叫？", response: "这片树荫，先替你留了一会儿清凉。\n你不用现在就想好未来。" },
  { id: "xixi", name: "西溪", city: "杭州 · 城市深处", scene: "garden", life: "如果在这里读书，你可能会抱着书走过老树和长路，把一个问题从教室带到树影里。", detail: "独属于这里的记忆：老校园的树与人文气息", question: "如果和一百年前的学生走同一段路，你想聊什么？", response: "你和这条树影里的路，\n从今天起有了一点小小的联系。" },
  { id: "huajiachi", name: "华家池", city: "杭州 · 池水相伴", scene: "pond", life: "如果在这里读书，你可能会在课后沿池边走一圈，看云影从水面慢慢游过去。", detail: "独属于这里的记忆：校园里的一池开阔水面", question: "你猜，一片云要用多久才能走过整片池水？", response: "水面不催促任何一片云。\n你也可以按照自己的速度来。" },
  { id: "zhijiang", name: "之江", city: "杭州 · 钱塘江畔", scene: "tower", life: "如果在这里读书，你可能会沿着山坡去上课，红砖楼在树影里，远处是钱塘江。", detail: "独属于这里的记忆：山坡、红砖与钟楼", question: "你猜，钟楼的声音会顺着江风走多远？", response: "红砖楼见过许多年轻的脸。\n今天，它也在你的想象里亮了一次。" },
  { id: "zhoushan", name: "舟山", city: "舟山 · 与海相邻", scene: "sea", life: "如果在这里读书，你可能会在海风里讨论潮汐、船舶和深蓝。海不是远方，是课堂的一部分。", detail: "独属于这里的记忆：海洋学科与吹进日常的海风", question: "如果给今天的海风起个名字，你会叫它什么？", response: "世界很大，海也很宽。\n你想到达的地方，可以慢慢寻找航线。" },
  { id: "haining", name: "海宁", city: "海宁 · 国际校区", scene: "global", life: "如果在这里读书，你可能会在课堂和食堂听见不同语言，一次讨论也可能有好几种口音。", detail: "独属于这里的记忆：不同文化在同一间课堂相遇", question: "如果能认识一位远方来的同学，你想先问什么？", response: "从今天起，世界不只是地图。\n它也可以是一张等着交谈的课桌。" },
];

const people = [
  { id: "tinker", title: "拆东西的人", short: "看到复杂的东西，总想弄明白它里面怎么转的。", icon: "tinker", sceneTitle: "把好奇心，放在桌面上。", daily: "一只不亮的台灯被慢慢拆开，零件在桌上排成小小的星座。今天没有找到答案也没关系，至少又知道了一个“原来这里是这样”。", directions: ["计算机", "电子信息", "机械工程"] },
  { id: "why", title: "追问为什么的人", short: "一个问题没想明白，吃饭时也会在脑子里转。", icon: "why", sceneTitle: "让问题，再往前走一步。", daily: "草稿纸上画满了箭头，一个问题分出三个新问题。窗外的天慢慢暗下来，而纸上的某一条线，忽然有了继续往下走的方向。", directions: ["数学", "物理", "化学与生命科学"] },
  { id: "care", title: "想让别人好受一点的人", short: "看见别人难受，总想轻轻做一点什么。", icon: "care", sceneTitle: "温柔，也可以很有力量。", daily: "实验室的一天很长。洗手、记录、再核对一次数据。那些看起来遥远的认真，也许有一天会变成一个人真真切切的一点好受。", directions: ["医学", "药学", "生命科学"] },
  { id: "beauty", title: "喜欢把东西变好看的人", short: "一张纸、一束光，都能让你想到新的可能。", icon: "beauty", sceneTitle: "给日常，多一种好看的可能。", daily: "窗边的模型被阳光投出长长的影子。有人把一张草图翻过来，又画了一种新的入口：让走进来的人，第一眼就看见树。", directions: ["建筑学", "设计学", "艺术与考古"] },
  { id: "motion", title: "想造会动的东西的人", short: "如果它能站起来、走两步，你会特别开心。", icon: "motion", sceneTitle: "让想象，试着向前一步。", daily: "小小的机器第一次没有按预想的路线前进。大家围着它笑了一会儿，然后蹲下来重新调整。第七次，它终于稳稳地走过那条线。", directions: ["机器人工程", "自动化", "机械工程"] },
  { id: "world", title: "在意世界的人", short: "一片田、一条河，都是你认真关心的事。", icon: "world", sceneTitle: "把关心，变成具体的小事。", daily: "有人蹲在田边记下叶片的颜色，也有人把水样一瓶瓶标好。改变世界听起来很大，但常常从认真照顾一小片土地开始。", directions: ["农学", "环境科学", "公共管理"] },
];

const motherMessages = [
  { id: "mom-0", text: "今天看你做数学题皱眉头，没敢打扰你。\n就是想让你知道，你皱眉的样子也挺好看的。" },
  { id: "mom-1", text: "浙大很大，但妈妈觉得，\n你走到哪里，哪里就不小。" },
  { id: "mom-2", text: "不用急。\n紫金港的灯又不会跑。" },
  { id: "mom-3", text: "你不需要每一天都斗志满满。\n累了就靠一会儿，妈妈一直在。" },
  { id: "mom-4", text: "我喜欢你说起未来时眼睛亮亮的样子，\n也喜欢那个什么都没想、只是开怀大笑的你。" },
];

const newsItems = [
  { id: "admissions-2027", date: "2026-12-02", category: "招生", title: "浙江大学启动2027年本科招生工作", source: "浙江大学融媒体中心", summary: "新一年的招生工作已经启动；具体政策仍以对应年份正式公布为准。", url: "https://www.zju.edu.cn/2026/1202/c94374a3233745/page.htm" },
  { id: "robot-evolution", date: "2026-11-30", category: "科研", title: "让机器人学会完成一连串任务：具身智能自进化模型发布", source: "央视网 · 浙大官网收录", summary: "浙江大学人工智能学院团队参与研究，让机器人不只完成一个动作，还能拆解并推进连续任务。", url: "https://business.cctv.com/2026/11/30/ARTIP0xp5W4GCU4QW9F4bO0Z261130.shtml", featured: true },
  { id: "bio-manufacturing", date: "2026-11-30", category: "科研", title: "浙江大学生物制造交叉研究中心成立", source: "浙江大学官方微信", summary: "认识一个把生命科学和工程制造放在一起探索的新平台。", url: "https://mp.weixin.qq.com/s/HxAUm4jg89jhSa2Y4YoLvQ" },
  { id: "campus-sports", date: "2026-11-27", category: "校园生活", title: "想运动却迈不开腿？校园体育如何“圈粉”年轻人", source: "中国青年报 · 浙大官网收录", summary: "从体育课、运动社团和一位同伴，看看大学里的运动日常。", url: "https://news.youth.cn/sh/202611/t20261127_16986219.htm" },
];

const resources = [
  { mark: "专", title: "专业与创新班", description: "从院系和培养项目认识专业方向", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/yxsz/list.htm" },
  { mark: "学", title: "人才培养", description: "了解进入浙大以后怎样学习和成长", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/87255/list.htm" },
  { mark: "招", title: "招生信息公开", description: "查章程、政策、历年信息与联系方式", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/87245/list.htm" },
  { mark: "活", title: "校园生活", description: "看看食堂、活动和真实的校园片段", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/87257/list.htm" },
  { mark: "校", title: "校区信息", description: "继续认识七个校区与学校机构", source: "浙江大学官网", url: "https://www.zju.edu.cn/xqxx2/list.htm" },
  { mark: "政", title: "浙江教育考试院", description: "选科、学考与高考政策以当年公布为准", source: "浙江省教育考试院", url: "https://www.zjzs.net/" },
];

let artInstance = 0;

function sceneSvg(scene) {
  const id = `art-${scene}-${artInstance++}`;
  const palettes = {
    lake: ["#efc7d2", "#fff0dc", "#b99aa1", "#deb7c2", "#75656b", "#df809f"],
    forest: ["#e6c9cf", "#fff0dc", "#a9989c", "#d3c1bd", "#68756c", "#cf8b99"],
    garden: ["#edd2d2", "#fff1df", "#b09e99", "#d7c4ba", "#748074", "#b98183"],
    pond: ["#eccbd5", "#fff0dd", "#b19ca4", "#d8b9c2", "#6f7b75", "#d297a4"],
    tower: ["#e8c5d0", "#ffefdc", "#a99a9a", "#d7b8be", "#6e7770", "#ae7276"],
    sea: ["#d8c5d5", "#fff0df", "#9e97ab", "#cbb8ca", "#676477", "#d58ba2"],
    global: ["#e8c9d4", "#fff0de", "#a597a2", "#d5bec6", "#6f7079", "#bb8593"],
    library: ["#e7cbd1", "#fff0dd", "#aa999d", "#d5bfc0", "#776c70", "#c68d98"],
    books: ["#e9c7d3", "#ffefdd", "#aa96a1", "#d5bdc4", "#726572", "#d67f9e"],
    letter: ["#ead0d5", "#fff1df", "#ad9b9e", "#d7c2bf", "#7a7370", "#c48795"],
  };
  const p = palettes[scene] || palettes.lake;
  const start = `<defs><linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient><pattern id="${id}-grain" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".55" fill="#fff" opacity=".2"/><circle cx="10" cy="9" r=".45" fill="#46222f" opacity=".04"/></pattern></defs><rect width="360" height="210" fill="url(#${id}-sky)"/><circle cx="278" cy="48" r="25" fill="#fff4dc" opacity=".8"/><g fill="none" stroke="#fffaf5" stroke-width="1.2" opacity=".7" stroke-linecap="round"><path d="M35 44c19-7 37-6 52-1M48 52c13-3 24-3 34-1M241 82c15-4 31-3 46 1"/></g>`;
  const end = `<rect width="360" height="210" fill="url(#${id}-grain)"/><g fill="#fff8e8" opacity=".85"><circle cx="323" cy="31" r="2"/><path d="m331 42 1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5 4.5-1.5z"/></g>`;
  const scenes = {
    lake: `<path d="M0 116Q62 86 121 111T247 105T360 102V145H0Z" fill="${p[2]}" opacity=".48"/><g fill="#a5858e"><path d="M192 70h112v61H192zM203 61h24v70h-24zM272 53h18v78h-18z"/><path d="m187 70 61-22 61 22z" fill="#8f737e"/></g><g stroke="#f8e7df" stroke-width="2" opacity=".75"><path d="M204 83h13m12 0h13m12 0h13m12 0h13M204 95h13m12 0h13m12 0h13m12 0h13M204 107h13m12 0h13m12 0h13m12 0h13"/></g><path d="M0 125Q89 113 165 128T360 121V210H0Z" fill="${p[3]}"/><g fill="none" stroke="#fae8e5" opacity=".65" stroke-linecap="round"><path d="M128 146h117m-89 12h146m-175 16h92m61-32h48M34 183h122"/><path d="m222 130-12 49m27-50-5 57m24-58 8 47m18-49 15 43" opacity=".35"/></g><path d="M0 164q57-26 112 4t111 11q69-25 137-2v33H0Z" fill="${p[4]}"/><g fill="#657068"><path d="M28 151h7v45h-7z"/><circle cx="31" cy="137" r="24"/><circle cx="15" cy="151" r="17"/><circle cx="48" cy="150" r="19"/></g><path d="M257 172v20m-7 0 7-20 7 20" fill="none" stroke="#735e62" stroke-width="2"/><circle cx="257" cy="167" r="4" fill="#e7c4ad"/><path d="M251 173q6-5 12 0l-2 11h-8z" fill="${p[5]}"/>`,
    forest: `<path d="M0 103Q66 32 140 91T262 82T360 70V140H0Z" fill="${p[2]}" opacity=".55"/><path d="M0 125Q76 76 149 116t108-7q55-40 103-22v68H0Z" fill="${p[4]}" opacity=".45"/><g fill="#9d898b"><path d="M206 79h101v66H206z"/><path d="m196 79 60-24 61 24z" fill="#806f73"/></g><g stroke="#f3e4d8" stroke-width="2" opacity=".75"><path d="M219 94h16m12 0h16m12 0h16M219 108h16m12 0h16m12 0h16M219 122h16m12 0h16m12 0h16"/></g><path d="M0 148q97-17 180 4t180-2v60H0Z" fill="${p[3]}"/><path d="M154 210q39-60 100-62l34 2q-62 9-82 60z" fill="#e3cdb7"/><g fill="${p[4]}"><path d="M43 103h8v85h-8zM99 82h7v79h-7zM323 91h8v91h-8z"/><circle cx="47" cy="91" r="37"/><circle cx="23" cy="111" r="27"/><circle cx="100" cy="72" r="33"/><circle cx="326" cy="80" r="37"/><circle cx="348" cy="107" r="28"/></g><g fill="#859087"><circle cx="48" cy="74" r="24"/><circle cx="106" cy="58" r="21"/><circle cx="318" cy="62" r="25"/></g>`,
    garden: `<path d="M0 131q80-40 156-8t204-16v55H0Z" fill="${p[2]}" opacity=".5"/><g fill="#aa8e89"><path d="M91 67h180v84H91z"/><path d="m78 67 102-28 105 28z" fill="#866f70"/></g><g fill="#f0dfcb"><path d="M108 83h24v29h-24zM148 83h24v29h-24zM190 83h24v29h-24zM231 83h24v29h-24zM169 122h25v29h-25z"/></g><path d="M0 143q78-20 153 4t207-6v69H0Z" fill="${p[3]}"/><path d="M136 210q12-54 51-66h23q-26 26-31 66z" fill="#e4ceb7"/><g fill="${p[4]}"><path d="M50 76h8v108h-8zM298 68h8v113h-8z"/><circle cx="54" cy="69" r="43"/><circle cx="25" cy="100" r="32"/><circle cx="303" cy="58" r="43"/><circle cx="334" cy="87" r="31"/></g>`,
    pond: `<path d="M0 119q64-33 130-7t116-5q62-33 114-12v57H0Z" fill="${p[2]}" opacity=".55"/><g fill="#9b898b"><path d="M63 87h77v46H63zM229 75h57v57h-57z"/><path d="m52 87 49-24 50 24zM219 75l38-22 40 22z" fill="#7c7073"/></g><path d="M0 127q89-13 180 2t180-3v84H0Z" fill="${p[3]}"/><g fill="none" stroke="#f7e6e2" stroke-linecap="round"><path d="M24 151h99m42 5h133M47 182h160m45-20h68M174 198h112" opacity=".7"/></g><path d="M0 186q57-45 125-6t117 3q57-31 118-2v29H0Z" fill="${p[4]}"/><path d="M106 157q42-38 88 0" fill="none" stroke="#dfc3b0" stroke-width="7"/><path d="M108 158q40-30 84 0" fill="none" stroke="#94777b" stroke-width="2"/><g fill="#65766b"><circle cx="31" cy="155" r="28"/><circle cx="324" cy="146" r="33"/><path d="M27 158h7v40h-7zM321 150h7v45h-7z"/></g>`,
    tower: `<path d="M0 117q72-51 142-10t114-14q54-38 104-16v73H0Z" fill="${p[2]}" opacity=".5"/><path d="M0 155q94-26 175 1t185-4v58H0Z" fill="${p[3]}"/><g fill="${p[5]}"><path d="M126 91h128v68H126zM169 43h48v106h-48z"/><path d="m164 43 29-25 29 25zM116 91l74-24 74 24z" fill="#8d676c"/></g><g fill="#f3e3cf"><path d="M143 110h17v24h-17zM226 110h14v24h-14zM183 112h21v37h-21z"/></g><circle cx="193" cy="67" r="12" fill="#f6e8d4"/><path d="M193 59v8l6 3" fill="none" stroke="#8b7374" stroke-width="1.5"/><path d="M0 181q72-25 134-2t116-5q58-17 110-4v40H0Z" fill="${p[4]}"/><g fill="#627166"><path d="M54 86h8v101h-8zM295 73h8v107h-8z"/><circle cx="58" cy="81" r="38"/><circle cx="29" cy="109" r="31"/><circle cx="299" cy="68" r="40"/><circle cx="334" cy="93" r="31"/></g><g fill="none" stroke="#f5e3df" opacity=".6"><path d="M215 170h102M234 180h78M154 192h143"/></g>`,
    sea: `<path d="M0 104q63-20 123 1t118-2q60-20 119-5v39H0Z" fill="${p[2]}" opacity=".4"/><path d="M0 121q94-14 176 1t184-3v91H0Z" fill="${p[3]}"/><g fill="none" stroke="#f4e4e6" opacity=".65"><path d="M0 146q26-8 52 0t52 0 52 0 52 0 52 0 52 0 52 0M0 174q34-9 68 0t68 0 68 0 68 0 68 0M21 197h98m94 0h123"/></g><path d="m88 150 125-1-24 25h-70z" fill="#f7eee4"/><path d="M126 118h49v31h-49zM139 100h22v18h-22z" fill="#eee3df"/><path d="M150 78v40m0-37 30 14h-30" fill="none" stroke="${p[4]}" stroke-width="2"/><path d="M111 158h80" stroke="${p[5]}" stroke-width="4"/><path d="M0 193q67-23 119 17H0Z" fill="${p[4]}"/><g fill="none" stroke="#7c7180" stroke-width="1.2"><path d="M62 55q6-6 12 0 6-6 12 0M98 40q5-5 10 0 5-5 10 0"/></g>`,
    global: `<path d="M0 131q87-32 164-3t196-15v52H0Z" fill="${p[2]}" opacity=".48"/><g fill="#9e8c96"><path d="M60 75h91v77H60zM210 55h93v97h-93z"/></g><path d="M151 92q30-45 59 0v60h-59z" fill="#eadcd5"/><path d="M164 94q16-26 32 0v58h-32z" fill="#998b98"/><g stroke="#f4e5df" stroke-width="2" opacity=".8"><path d="M75 89h61M75 105h61M75 121h61M225 72h62M225 89h62M225 106h62M225 123h62M88 77v56m23-56v56M240 58v76m25-76v76"/></g><path d="M0 151q85-16 172 1t188-1v59H0Z" fill="${p[3]}"/><path d="M133 210q17-59 48-60 34 4 52 60z" fill="#e2cbb9"/><g fill="${p[4]}"><path d="M34 111h7v76h-7zM321 106h7v77h-7z"/><circle cx="37" cy="103" r="29"/><circle cx="324" cy="98" r="30"/></g><circle cx="267" cy="171" r="4" fill="#dfbda9"/><path d="M262 177q5-5 10 0l2 15h-14z" fill="${p[5]}"/>`,
    library: `<path d="M0 0h360v210H0z" fill="#e8d8d1" opacity=".35"/><path d="M33 22h173v135H33z" fill="#f5e8da"/><path d="M46 34h147v110H46z" fill="${p[0]}"/><path d="M45 106q53-32 101-2t60-7v47H45z" fill="${p[2]}" opacity=".55"/><path d="M119 34v110M46 88h147" stroke="#f1dfd3" stroke-width="6"/><path d="M248 30h79v127h-79z" fill="#938086"/><g fill="#d4b3a8"><path d="M257 42h8v29h-8zM268 47h7v24h-7zM278 39h9v32h-9zM291 45h7v26h-7zM301 41h10v30h-10zM257 89h9v30h-9zM270 84h8v35h-8zM282 92h7v27h-7zM294 83h8v36h-8zM305 90h7v29h-7z"/></g><path d="M0 158h360v52H0z" fill="#b39690"/><path d="m103 171 64-6 50 10-62 8z" fill="#f7e9da"/><path d="m103 171 52 12 62-8-50-3z" fill="#dfcec3"/><path d="m167 165-12 18" stroke="#a78c87"/><path d="M242 164h31l-4 24h-23zM273 169q14-2 10 9-2 7-12 4" fill="#eee0d7" stroke="#eee0d7" stroke-width="3"/>`,
    books: `<path d="M0 129q84-35 166-2t194-12v95H0Z" fill="${p[2]}" opacity=".5"/><path d="M0 165h360v45H0z" fill="${p[4]}"/><path d="M71 141q55-23 108 9v46q-52-30-108-9zM179 150q55-32 111-9v46q-56-21-111 9z" fill="#f6e8d8"/><path d="M179 150v46" stroke="#b79d98" stroke-width="2"/><g fill="none" stroke="#c8aca8"><path d="M87 154q34-9 72 6M87 166q34-9 72 6M199 160q35-15 72-6M199 172q35-15 72-6"/></g><g fill="none" stroke="${p[5]}" stroke-width="1.2"><path d="m179 35 4 15 15 4-15 4-4 15-4-15-15-4 15-4zM260 80l2 8 8 2-8 2-2 8-2-8-8-2 8-2zM91 71l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/></g>`,
    letter: `<path d="M0 143h360v67H0z" fill="#bea09a"/><path d="M0 147q95-16 188 2t172-2v63H0Z" fill="#ceb3a8"/><g transform="rotate(-5 179 124)"><path d="M78 63h191v111H78z" fill="#f8eadb"/><path d="m78 63 96 69 95-69" fill="#edd9cd"/><path d="m78 174 68-60q28-20 56 0l67 60" fill="#f3e1d2"/></g><path d="m236 164 66-78" stroke="#7c6c72" stroke-width="5" stroke-linecap="round"/><path d="m300 88 7-8" stroke="#d1ab91" stroke-width="5"/><path d="M55 155q-2-47 21-75M72 108Q43 95 48 80q22 0 24 28ZM69 96q24-20 31-6-7 18-31 6Z" fill="none" stroke="#798777" stroke-width="2"/><path d="M29 153h39l-5 34H34z" fill="#e4c9b7"/>`,
  };
  return `<svg viewBox="0 0 360 210" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${start}${scenes[scene] || scenes.lake}${end}</svg>`;
}

function personIcon(name) {
  const icons = {
    tinker: '<rect x="6" y="6" width="18" height="18" rx="4"/><path d="M10 10h4v4h-4zM17 10h3M18.5 8.5v3M10 18h3M11.5 16.5v3M17 17l2 2M19 16v5M3 12h3M4.5 9v6M24 15h-3"/>',
    why: '<circle cx="12.5" cy="11.5" r="7.5"/><path d="m18 17 5 5M10 9.5c.3-3 5.2-3 5.2 0 0 2-2.7 2.1-2.7 4M12.8 16.5h.01"/>',
    care: '<path d="M15 23S3 16.5 3 8.8C3 2.3 11.7 1.1 15 6.4 18.3 1.1 27 2.3 27 8.8 27 16.5 15 23 15 23Z" transform="scale(.82) translate(2.7 1.5)"/><path d="M10 12h8M14 8v8"/>',
    beauty: '<path d="M4 21 7 8l10-5 4 4-5 10-12 4ZM7 8l9 9M4 21l5-2M16 4l4 4M4 5h4M6 3v4"/>',
    motion: '<rect x="4" y="7" width="20" height="15" rx="5"/><path d="M14 7V3M11 3h6M9 13h.01M19 13h.01M9 17q5 3 10 0M1 12v5M27 12v5"/>',
    world: '<path d="M21 4C10 4 4 9 5 17c1 6 8 7 12 3 5-5 4-16 4-16Z"/><path d="M3 26c3-8 8-12 15-17M9 18l-1-6M12 14h6"/>',
  };
  return `<svg viewBox="0 0 30 30" aria-hidden="true">${icons[name] || icons.why}</svg>`;
}

window.QS_CONTENT = { fragments, campuses, people, motherMessages, newsItems, resources, sceneSvg, personIcon };
})();
