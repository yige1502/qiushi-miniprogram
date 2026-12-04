const photos = {
  zijingang: "/assets/campus/zijingang.jpg",
  yuquan: "/assets/campus/yuquan.jpg",
  xixi: "/assets/campus/xixi.jpg",
  huajiachi: "/assets/campus/huajiachi.jpg",
  zhijiang: "/assets/campus/zhijiang.jpg",
  zhoushan: "/assets/campus/zhoushan.jpg",
  haining: "/assets/campus/haining.jpg",
};

const fragments = [
  { tag: "校园一瞥", image: photos.zijingang, text: "启真湖的风，把教学楼的影子吹得轻轻晃动。有人抱着书走过，也有人只是停下来看了一会儿水。", location: "紫金港 · 启真湖" },
  { tag: "想象一刻", image: photos.xixi, text: "图书馆里很安静。翻书的声音、笔尖划过纸面的声音，都在陪一个人把问题想明白。", location: "浙大的一天 · 一个普通午后" },
  { tag: "校园一瞥", image: photos.zhijiang, text: "之江校区的红砖楼藏在绿荫里。走到高处，江面和天空一起亮起来。", location: "之江 · 红砖楼与钟楼" },
  { tag: "求是小事", image: photos.yuquan, text: "“求是”不只是两个字。它也是遇到问题时，愿意多问一句：“真的是这样吗？”", location: "校训 · 求是创新" },
  { tag: "妈妈的纸条", image: photos.huajiachi, text: "“你不用一下子成为很厉害的人。今天比昨天多懂一点，就很好。”", location: "妈妈悄悄放进来的一句话" },
  { tag: "校园想象", image: photos.haining, text: "一次小组讨论里，可能会听见不同的口音。世界有时就从一张课桌开始变大。", location: "海宁 · 国际校区" },
  { tag: "校园一瞥", image: photos.zhoushan, text: "舟山校区的风带着海的气息。关于潮汐、船舶和深海的问题，在这里有了具体的方向。", location: "舟山 · 向海而生" },
  { tag: "想象一刻", image: photos.yuquan, text: "玉泉的树荫把夏天挡在外面。实验没出结果的时候，就先到楼下走一小圈。", location: "玉泉 · 一个普通午后" },
];

// 校区照片来源：浙江大学官网 Explore our Campuses
// https://www.zju.edu.cn/english/visiting/list.htm
const campuses = [
  { id: "zijingang", name: "紫金港", city: "杭州 · 主校区", image: photos.zijingang, life: "如果在这里读书，你可能会在启真湖边绕一小段路，看水面把教学楼的灯一盏盏收进去。", detail: "启真湖的水面与晚风", question: "你猜，清晨和夜晚，哪一个时刻的湖面更安静？", response: "今天的你，知道这里有一片湖。\n以后的某个傍晚，也许你会想起今天。", flipped: false },
  { id: "yuquan", name: "玉泉", city: "杭州 · 老和山下", image: photos.yuquan, life: "如果在这里读书，你可能会穿过树荫去上课，抬头是山，转身又是一栋藏着好奇心的楼。", detail: "老和山下的浓郁绿意", question: "你猜，山里的清晨能听见几种鸟叫？", response: "这片树荫，先替你留了一会儿清凉。\n你不用现在就想好未来。", flipped: false },
  { id: "xixi", name: "西溪", city: "杭州 · 城市深处", image: photos.xixi, life: "如果在这里读书，你可能会抱着书走过老树和长路，把一个问题从教室带到树影里。", detail: "老校园的树与人文气息", question: "如果和一百年前的学生走同一段路，你想聊什么？", response: "你和这条树影里的路，\n从今天起有了一点小小的联系。", flipped: false },
  { id: "huajiachi", name: "华家池", city: "杭州 · 池水相伴", image: photos.huajiachi, life: "如果在这里读书，你可能会在课后沿池边走一圈，看云影从水面慢慢游过去。", detail: "校园里的一池开阔水面", question: "你猜，一片云要用多久才能走过整片池水？", response: "水面不催促任何一片云。\n你也可以按照自己的速度来。", flipped: false },
  { id: "zhijiang", name: "之江", city: "杭州 · 钱塘江畔", image: photos.zhijiang, life: "如果在这里读书，你可能会沿着山坡去上课，红砖楼在树影里，远处是钱塘江。", detail: "山坡、红砖与钟楼", question: "你猜，钟楼的声音会顺着江风走多远？", response: "红砖楼见过许多年轻的脸。\n今天，它也在你的想象里亮了一次。", flipped: false },
  { id: "zhoushan", name: "舟山", city: "舟山 · 与海相邻", image: photos.zhoushan, life: "如果在这里读书，你可能会在海风里讨论潮汐、船舶和深蓝。海不是远方，是课堂的一部分。", detail: "海洋学科与吹进日常的海风", question: "如果给今天的海风起个名字，你会叫它什么？", response: "世界很大，海也很宽。\n你想到达的地方，可以慢慢寻找航线。", flipped: false },
  { id: "haining", name: "海宁", city: "海宁 · 国际校区", image: photos.haining, life: "如果在这里读书，你可能会在课堂和食堂听见不同语言，一次讨论也可能有好几种口音。", detail: "不同文化在同一间课堂相遇", question: "如果能认识一位远方来的同学，你想先问什么？", response: "从今天起，世界不只是地图。\n它也可以是一张等着交谈的课桌。", flipped: false },
];

const people = [
  { id: "tinker", title: "拆东西的人", short: "看到复杂的东西，总想弄明白它里面怎么转的。", mark: "拆", sceneTitle: "把好奇心，放在桌面上。", daily: "一只不亮的台灯被慢慢拆开，零件在桌上排成小小的星座。今天没有找到答案也没关系，至少又知道了一个“原来这里是这样”。", directions: ["计算机", "电子信息", "机械工程"] },
  { id: "why", title: "追问为什么的人", short: "一个问题没想明白，吃饭时也会在脑子里转。", mark: "问", sceneTitle: "让问题，再往前走一步。", daily: "草稿纸上画满了箭头，一个问题分出三个新问题。窗外的天慢慢暗下来，而纸上的某一条线，忽然有了继续往下走的方向。", directions: ["数学", "物理", "化学与生命科学"] },
  { id: "care", title: "想让别人好受一点的人", short: "看见别人难受，总想轻轻做一点什么。", mark: "暖", sceneTitle: "温柔，也可以很有力量。", daily: "实验室的一天很长。洗手、记录、再核对一次数据。那些看起来遥远的认真，也许有一天会变成一个人真真切切的一点好受。", directions: ["医学", "药学", "生命科学"] },
  { id: "beauty", title: "喜欢把东西变好看的人", short: "一张纸、一束光，都能让你想到新的可能。", mark: "美", sceneTitle: "给日常，多一种好看的可能。", daily: "窗边的模型被阳光投出长长的影子。有人把一张草图翻过来，又画了一种新的入口：让走进来的人，第一眼就看见树。", directions: ["建筑学", "设计学", "艺术与考古"] },
  { id: "motion", title: "想造会动的东西的人", short: "如果它能站起来、走两步，你会特别开心。", mark: "造", sceneTitle: "让想象，试着向前一步。", daily: "小小的机器第一次没有按预想的路线前进。大家围着它笑了一会儿，然后蹲下来重新调整。第七次，它终于稳稳地走过那条线。", directions: ["机器人工程", "自动化", "机械工程"] },
  { id: "world", title: "在意世界的人", short: "一片田、一条河，都是你认真关心的事。", mark: "野", sceneTitle: "把关心，变成具体的小事。", daily: "有人蹲在田边记下叶片的颜色，也有人把水样一瓶瓶标好。改变世界听起来很大，但常常从认真照顾一小片土地开始。", directions: ["农学", "环境科学", "公共管理"] },
];

const motherMessages = [
  { id: "mom-0", text: "今天看你做数学题皱眉头，没敢打扰你。\n就是想让你知道，你皱眉的样子也挺好看的。" },
  { id: "mom-1", text: "浙大很大，但妈妈觉得，\n你走到哪里，哪里就不小。" },
  { id: "mom-2", text: "不用急。\n紫金港的灯又不会跑。" },
  { id: "mom-3", text: "你不需要每一天都斗志满满。\n累了就靠一会儿，妈妈一直在。" },
  { id: "mom-4", text: "我喜欢你说起未来时眼睛亮亮的样子，\n也喜欢那个什么都没想、只是开怀大笑的你。" },
];

const newsItems = [
  { id: "admissions-2027", date: "2026-12-02", shortDate: "12月02日", category: "招生", title: "浙江大学启动2027年本科招生工作", source: "浙江大学融媒体中心", summary: "新一年的招生工作已经启动；具体政策仍以对应年份正式公布为准。", url: "https://www.zju.edu.cn/2026/1202/c94374a3233745/page.htm" },
  { id: "robot-evolution", date: "2026-11-30", shortDate: "11月30日", category: "科研", title: "让机器人学会完成一连串任务：具身智能自进化模型发布", source: "央视网 · 浙大官网收录", summary: "浙江大学人工智能学院团队参与研究，让机器人不只完成一个动作，还能拆解并推进连续任务。", url: "https://business.cctv.com/2026/11/30/ARTIP0xp5W4GCU4QW9F4bO0Z261130.shtml", featured: true },
  { id: "bio-manufacturing", date: "2026-11-30", shortDate: "11月30日", category: "科研", title: "浙江大学生物制造交叉研究中心成立", source: "浙江大学官方微信", summary: "认识一个把生命科学和工程制造放在一起探索的新平台。", url: "https://mp.weixin.qq.com/s/HxAUm4jg89jhSa2Y4YoLvQ" },
  { id: "campus-sports", date: "2026-11-27", shortDate: "11月27日", category: "校园生活", title: "想运动却迈不开腿？校园体育如何“圈粉”年轻人", source: "中国青年报 · 浙大官网收录", summary: "从体育课、运动社团和一位同伴，看看大学里的运动日常。", url: "https://news.youth.cn/sh/202611/t20261127_16986219.htm" },
];

const resources = [
  { mark: "专", title: "专业与创新班", description: "从院系和培养项目认识专业方向", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/yxsz/list.htm" },
  { mark: "学", title: "人才培养", description: "了解进入浙大以后怎样学习和成长", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/87255/list.htm" },
  { mark: "招", title: "招生信息公开", description: "查章程、政策、历年信息与联系方式", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/87245/list.htm" },
  { mark: "活", title: "校园生活", description: "看看食堂、活动和真实的校园片段", source: "浙大本科招生网", url: "https://zdzsc.zju.edu.cn/87257/list.htm" },
  { mark: "校", title: "校区信息", description: "继续认识七个校区与学校机构", source: "浙江大学官网", url: "https://www.zju.edu.cn/xqxx2/list.htm" },
  { mark: "政", title: "浙江教育考试院", description: "选科、学考与高考政策以当年公布为准", source: "浙江省教育考试院", url: "https://www.zjzs.net/" },
];

module.exports = { fragments, campuses, people, motherMessages, newsItems, resources };
