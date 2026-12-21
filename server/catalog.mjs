// 孩子成长工作台 - 打卡项词典、Lichess 完整“将杀”7大课全拆解与两层章节目录（100% 纯简体中文）

export const DEFAULT_CHECKIN_ITEMS = [
  {
    key: 'chores',
    name: '做家务',
    badgeName: '勤劳小能手',
    icon: '🧹',
    color: '#d97724',
    mode: 'direct',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 1,
    desc: '整理玩具、扫地、帮忙收碗筷等',
    voiceClips: [
      {
        id: 'chores_1',
        audio: '/audio/praise/chores_1.mp3',
        text: '哇，你主动帮家里干活啦！这么勤劳懂事的小帮手，爸爸妈妈心里暖暖的，继续加油呀！'
      },
      {
        id: 'chores_2',
        audio: '/audio/praise/chores_2.mp3',
        text: '把事情收拾得整整齐齐，你真能干！爱劳动的小朋友最让人骄傲，为你竖起大拇指！'
      },
      {
        id: 'chores_3',
        audio: '/audio/praise/chores_3.mp3',
        text: '辛苦啦小能手！今天又帮家里分担了家务，你的勤劳和贴心让大家特别开心，给你点个大大的赞！'
      }
    ]
  },
  {
    key: 'dance',
    name: '舞蹈',
    badgeName: '闪亮小舞者',
    icon: '💃',
    color: '#d64f7d',
    mode: 'direct',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 2,
    desc: '认真完成舞蹈基本功或舞段练习',
    voiceClips: [
      {
        id: 'dance_1',
        audio: '/audio/praise/dance_1.mp3',
        text: '刚才跳得太美啦！你的每一个动作都认真又舒展，坚持练习的样子真的在发光呢！'
      },
      {
        id: 'dance_2',
        audio: '/audio/praise/dance_2.mp3',
        text: '小舞者真棒！基本功虽然有一点点累，可你坚持下来了，这份毅力特别了不起！'
      },
      {
        id: 'dance_3',
        audio: '/audio/praise/dance_3.mp3',
        text: '哇，舞步越来越轻盈优雅啦！每天多练一点点，舞台上闪闪发光的你一定会越来越自信！'
      }
    ]
  },
  {
    key: 'guzheng',
    name: '古筝',
    badgeName: '小小演奏家',
    icon: '🎵',
    color: '#8b5fbf',
    mode: 'direct',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 3,
    desc: '专注练习古筝指法与曲目',
    voiceClips: [
      {
        id: 'guzheng_1',
        audio: '/audio/praise/guzheng_1.mp3',
        text: '叮叮咚咚的琴声真好听！你静下心来认真弹琴的样子特别有气质，小小演奏家真厉害！'
      },
      {
        id: 'guzheng_2',
        audio: '/audio/praise/guzheng_2.mp3',
        text: '手指拨弦越来越稳、越来越有感觉啦！只要每天用心练一会儿，优美的旋律就会一直陪着你！'
      },
      {
        id: 'guzheng_3',
        audio: '/audio/praise/guzheng_3.mp3',
        text: '真棒呀！刚才练古筝的时候好专注，连曲子都变得更动听了，坚持下去你一定会越来越出色！'
      }
    ]
  },
  {
    key: 'reading',
    name: '读书',
    badgeName: '智慧小书虫',
    icon: '📖',
    color: '#2f78b7',
    mode: 'direct',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 4,
    desc: '静心阅读绘本或课外好书',
    voiceClips: [
      {
        id: 'reading_1',
        audio: '/audio/praise/reading_1.mp3',
        text: '又能安静下来看书啦，你真是个爱思考的小书虫！每一本好书都在悄悄给你增加智慧和力量呢！'
      },
      {
        id: 'reading_2',
        audio: '/audio/praise/reading_2.mp3',
        text: '沉浸在书里的你特别迷人！今天又认识了新的故事和知识，爱阅读的好习惯会让你越来越聪明！'
      },
      {
        id: 'reading_3',
        audio: '/audio/praise/reading_3.mp3',
        text: '太棒了！能放下别的事情专心读书，这份定力真了不起，书里的奇妙世界正等着你继续探索呢！'
      }
    ]
  },
  {
    key: 'drawing',
    name: '画画',
    badgeName: '创意小画家',
    icon: '🎨',
    color: '#e08b1b',
    mode: 'direct',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 5,
    desc: '发挥想象力完成一幅绘画或手工',
    voiceClips: [
      {
        id: 'drawing_1',
        audio: '/audio/praise/drawing_1.mp3',
        text: '哇，你的想象力太丰富啦！色彩和线条都充满了你自己的想法，小小画家真了不起！'
      },
      {
        id: 'drawing_2',
        audio: '/audio/praise/drawing_2.mp3',
        text: '这幅作品画得真用心！每一笔都能看出你的认真和创意，保持这份热爱，继续画出你的小宇宙吧！'
      },
      {
        id: 'drawing_3',
        audio: '/audio/praise/drawing_3.mp3',
        text: '真有艺术范儿！你观察得好仔细，画出来的画面特别生动，为你满满的创造力鼓掌！'
      }
    ]
  },
  {
    key: 'sports',
    name: '运动',
    badgeName: '活力小健将',
    icon: '🏃',
    color: '#2c9361',
    mode: 'direct',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 6,
    desc: '跳绳、跑步、打球或户外体能活动',
    voiceClips: [
      {
        id: 'sports_1',
        audio: '/audio/praise/sports_1.mp3',
        text: '动起来的样子元气满满！坚持锻炼能让身体越来越结实、精神越来越棒，活力小健将加油！'
      },
      {
        id: 'sports_2',
        audio: '/audio/praise/sports_2.mp3',
        text: '出一身汗是不是特别畅快？你刚才不怕累、坚持运动的样子超级帅气，身体棒棒的干啥都有劲！'
      },
      {
        id: 'sports_3',
        audio: '/audio/praise/sports_3.mp3',
        text: '太赞啦！今天又完成了一次运动打卡，多跑多跳长得高、心情好，你是精力充沛的小太阳！'
      }
    ]
  },
  {
    key: 'chess_puzzle',
    name: '下棋 · 习题',
    badgeName: '战术小大师',
    icon: '🧩',
    color: '#2e6f4e',
    mode: 'auto_puzzle',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 7,
    desc: '线上刷题达标自动打卡，完成纸质象棋作业也可手动打卡',
    voiceClips: [
      {
        id: 'chess_puzzle_1',
        audio: '/audio/praise/chess_puzzle_1.mp3',
        text: '这道棋题难不倒你呀！动脑筋一步步想清楚的感觉真酷，小棋手的脑瓜越来越灵活啦！'
      },
      {
        id: 'chess_puzzle_2',
        audio: '/audio/praise/chess_puzzle_2.mp3',
        text: '太聪明啦！认真钻研国际象棋习题，每一次思考都在让你变得更强大，棋艺又悄悄进步了一大步！'
      },
      {
        id: 'chess_puzzle_3',
        audio: '/audio/praise/chess_puzzle_3.mp3',
        text: '哇，战术小大师上线啦！不管是纸上做题还是棋盘推演，你认真思考的样子都特别厉害，继续保持！'
      }
    ]
  },
  {
    key: 'chess_game',
    name: '下棋 · 对弈',
    badgeName: '棋盘小勇士',
    icon: '🤖',
    color: '#3c6e8f',
    mode: 'auto_game',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 8,
    desc: '线上人机对弈或将杀通关自动打卡，线下对弈也可手动打卡',
    voiceClips: [
      {
        id: 'chess_game_1',
        audio: '/audio/praise/chess_game_1.mp3',
        text: '下完一盘完整的棋真了不起！敢于沉着思考、坚持到最后的小棋手，无论输赢都收获了满满的经验！'
      },
      {
        id: 'chess_game_2',
        audio: '/audio/praise/chess_game_2.mp3',
        text: '棋盘上的你勇敢又专注！每认真对弈一盘，你的大局观和算路就会更厉害一点，为你鼓掌！'
      },
      {
        id: 'chess_game_3',
        audio: '/audio/praise/chess_game_3.mp3',
        text: '精彩的一盘棋！你在棋盘前不急不躁、认真走好每一步，这份耐心和勇气就是最棒的棋手精神！'
      }
    ]
  },
  {
    key: 'awesome',
    name: '你真棒',
    badgeName: '超级小明星',
    icon: '👍',
    color: '#e85d4c',
    mode: 'direct',
    weeklyTarget: 1,
    rewardCents: 100,
    sortOrder: 9,
    desc: '表现特别优秀、认真守约、主动帮忙或有小进步随时奖励',
    voiceClips: [
      {
        id: 'awesome_1',
        audio: '/audio/praise/awesome_1.mp3',
        text: '你真的太棒啦！今天的表现超级优秀，看到你这么认真、懂事又努力，大家都为你感到骄傲！'
      },
      {
        id: 'awesome_2',
        audio: '/audio/praise/awesome_2.mp3',
        text: '给你一朵大大的小红花！你用行动证明了自己有多厉害，记住这份自信和快乐，你永远是最闪亮的小明星！'
      },
      {
        id: 'awesome_3',
        audio: '/audio/praise/awesome_3.mp3',
        text: '哇，必须狠狠夸夸你！今天的你特别让人惊喜，每一次小小的进步都值得被好好记住，继续做发光的自己吧！'
      }
    ]
  }
].map((item) => ({
  ...item,
  voiceLines: item.voiceClips.map((clip) => clip.text)
}));

export const DEFAULT_CHECKIN_ITEM_MAP = Object.fromEntries(
  DEFAULT_CHECKIN_ITEMS.map((item) => [item.key, item])
);

export const GRAND_SLAM_VOICE_CLIPS = [
  {
    id: 'grand_slam_1',
    audio: '/audio/praise/grand_slam_1.mp3',
    text: '哇塞，太了不起啦！本周所有的成长项目你全部都完成了，超级大满贯达成！你是自律又全能的超级小达人，为你欢呼！'
  },
  {
    id: 'grand_slam_2',
    audio: '/audio/praise/grand_slam_2.mp3',
    text: '恭喜你拿下本周超级大满贯！这一周你德智体美样样开花，坚持和努力终于点亮了全部勋章，爸爸妈妈为你超级骄傲！'
  }
];

export const GRAND_SLAM_VOICE_LINES = GRAND_SLAM_VOICE_CLIPS.map((clip) => clip.text);

export const EXTRA_VOICE_CLIPS = [
  {
    id: 'voice_on',
    audio: '/audio/praise/voice_on.mp3',
    text: '鼓励语音已经打开啦，每次认真打卡完成，我都会在这里为你加油夸奖哦！'
  }
];

export const ALL_PRAISE_AUDIO_CLIPS = [
  ...DEFAULT_CHECKIN_ITEMS.flatMap((item) => item.voiceClips),
  ...GRAND_SLAM_VOICE_CLIPS,
  ...EXTRA_VOICE_CLIPS
];

// ================= 对标 Lichess“将杀”整块的 3 套残局实战闯关大课（共 17 关） =================

export const DRILL_COURSES = [
  {
    key: 'piece_checkmates_1',
    groupKey: 'checkmate',
    name: '棋子将杀 I',
    subtitle: '基础将杀 · 6 关实战',
    icon: '👑',
    accent: '#8f5bd8',
    desc: '学会用基础大子把对方孤王逼到边线将死，支持每盘随机错位摆局练真本事！',
    stages: [
      {
        id: 'qr_mate',
        name: '后车错位杀王',
        desc: '白方皇后和车错位配合，一行一行把黑王逼到边线将死！',
        tip: '皇后和车保持错开在不同列，像两把梯子交替向上将军，注意不要逼和哦！',
        fen: '8/8/8/4k3/8/1Q6/R7/4K3 w - - 0 1',
        pieces: ['q', 'r'],
        staggered: true,
        aiLevel: 2
      },
      {
        id: 'two_rooks_mate',
        name: '双车杀王',
        desc: '经典“割草机”杀法，两辆车轮流将军把黑王赶到边线！',
        tip: '两辆车别站在同一行；如果黑王靠近某辆车，先把车远远拉到棋盘另一头再继续推！',
        fen: '8/8/8/4k3/8/1R6/R7/4K3 w - - 0 1',
        pieces: ['r', 'r'],
        staggered: true,
        aiLevel: 2
      },
      {
        id: 'qb_mate',
        name: '后象杀王',
        desc: '皇后与象配合，远近夹击将死孤王！',
        tip: '先用皇后限制黑王的活动格子，再用象在斜线上保护皇后完成贴身绝杀！',
        fen: '8/8/8/4k3/8/8/3Q1B2/4K3 w - - 0 1',
        pieces: ['q', 'b'],
        aiLevel: 2
      },
      {
        id: 'qn_mate',
        name: '后马杀王',
        desc: '皇后与小马默契配合，锁死黑王退路！',
        tip: '先把黑王赶到边缘，让小马跳到能守护皇后的位置，皇后就能贴脸将死！',
        fen: '8/8/8/4k3/8/8/3Q1N2/4K3 w - - 0 1',
        pieces: ['q', 'n'],
        aiLevel: 2
      },
      {
        id: 'q_mate',
        name: '单后杀王',
        desc: '用皇后把黑王关进“小盒子”，再请白王走过来协助贴脸将死！',
        tip: '口诀：皇后总走在和黑王呈“马步”的位置缩小包围圈，黑王到边后让白王走上去协助将死！',
        fen: '8/8/8/4k3/8/8/3Q4/4K3 w - - 0 1',
        pieces: ['q'],
        aiLevel: 2
      },
      {
        id: 'r_mate',
        name: '单车杀王',
        desc: '王车配合必修课：先占横线切王，再双王对峙由单车一击制胜！',
        tip: '让白王勇敢走上去和黑王隔一格面对面“对王”，再用单车在边线横向将军将死！',
        fen: '8/8/8/4k3/8/8/R7/4K3 w - - 0 1',
        pieces: ['r'],
        aiLevel: 2
      }
    ]
  },
  {
    key: 'piece_checkmates_2',
    groupKey: 'checkmate',
    name: '棋子将杀 II',
    subtitle: '高难将杀 · 7 关进阶',
    icon: '⚔️',
    accent: '#8f5bd8',
    desc: '完全对齐 Lichess 高难将杀：后对轻子/车、双象、车配轻子与双马对单兵！',
    stages: [
      {
        id: 'q_vs_b_mate',
        name: '后对单象杀王',
        desc: '白方皇后对黑方单象：先压迫黑王或捉双吃掉黑象，再完成将杀！',
        tip: '别让黑象白白堵住路线，用皇后找机会同时将军和捉象，或者请白王一起上前压缩空间！',
        fen: '8/8/4k3/3b4/8/8/3Q4/4K3 w - - 0 1',
        pieces: ['q'],
        blackPieces: ['b'],
        aiLevel: 3
      },
      {
        id: 'q_vs_n_mate',
        name: '后对单马杀王',
        desc: '白方皇后对黑方单马：小心别被黑马捉双，步步紧逼吃马杀王！',
        tip: '留意黑马的跳点别让它将军抽后！用白王和皇后把黑王与黑马分开就能稳稳获胜！',
        fen: '8/8/4k3/3n4/8/8/3Q4/4K3 w - - 0 1',
        pieces: ['q'],
        blackPieces: ['n'],
        aiLevel: 3
      },
      {
        id: 'q_vs_r_mate',
        name: '后对单车杀王',
        desc: '经典残局难题：先把黑王黑车逼到边线，再用精妙将军捉双吃掉黑车！',
        tip: '把黑王逼到边线后，寻找能同时将军又威胁黑车的捉双落点，吃掉车就变成单后杀王啦！',
        fen: '8/8/4k3/3r4/8/8/1Q6/4K3 w - - 0 1',
        pieces: ['q'],
        blackPieces: ['r'],
        aiLevel: 3
      },
      {
        id: 'bb_mate',
        name: '双象杀王',
        desc: '黑白双象并排像两堵斜墙，配合白王把黑王赶进角落将死！',
        tip: '把双象并排放在一起斜向推进，白王紧跟其后把黑王逼入棋盘一角！',
        fen: '8/8/8/4k3/8/8/2B2B2/4K3 w - - 0 1',
        pieces: ['b', 'b'],
        oppositeBishops: true,
        aiLevel: 3
      },
      {
        id: 'rb_mate',
        name: '车象杀王',
        desc: '单车加单象合力封锁黑王逃生通道！',
        tip: '让白王和象一起堵住斜线退路，再由单车在底线发出致命一击。',
        fen: '8/8/8/4k3/8/8/R4B2/4K3 w - - 0 1',
        pieces: ['r', 'b'],
        aiLevel: 3
      },
      {
        id: 'rn_mate',
        name: '车马杀王',
        desc: '单车加小马配合控制黑白双色格！',
        tip: '小马专管控制黑王逃跑的关键点，白王逼近后用单车封底绝杀。',
        fen: '8/8/8/4k3/8/8/R4N2/4K3 w - - 0 1',
        pieces: ['r', 'n'],
        aiLevel: 3
      },
      {
        id: 'nn_vs_p_mate',
        name: '双马对单兵杀王',
        desc: '大师级趣味残局：黑方多一颗小兵反而不会逼和，用一匹马堵住兵、另一匹马去将死！',
        tip: '关键思路：先别急着吃掉黑兵！用一只马在黑兵前面堵住它，逼黑王进角后再放开一匹马将杀！',
        fen: '7k/8/5K2/4N1p1/6N1/8/8/8 w - - 0 1',
        fixedOnly: true,
        aiLevel: 3
      }
    ]
  },
  {
    key: 'knight_bishop_mate',
    groupKey: 'checkmate',
    name: '马象将杀',
    subtitle: '互动课程 · 4 阶循序渐进',
    icon: '🐴',
    accent: '#8f5bd8',
    desc: '对标 Lichess 马象将杀互动课：从角落终杀、W形驱王到完整残局实战，手把手攻克最著名的残局！',
    stages: [
      {
        id: 'nb_stage_1',
        name: '第 1 关：正确角格终局杀',
        desc: '黑王已经被逼到了与白格象同色的 a8 角！只需几步巧妙配合即可完成马象将死！',
        tip: '白格象只能在 a8 或 h1 这两个白角将死黑王！用马控制 b8，白格象在斜线上发出绝杀！',
        fen: 'k7/8/1K2B3/1N6/8/8/8/8 w - - 0 1',
        fixedOnly: true,
        aiLevel: 3
      },
      {
        id: 'nb_stage_2',
        name: '第 2 关：W 形路线驱王',
        desc: '黑王躲进了与白格象不同色的 h8 错角！第一步跳马 f7 将军，用小马走“W 形”把黑王沿第 8 线赶去 a8 角！',
        tip: '记住小马从 f7→e5→d7→c5→b7 走出字母 W 的路线，配合白格象和白王一步步把黑王赶到 a8 正确角！',
        fen: '7k/8/4BK2/6N1/8/8/8/8 w - - 0 1',
        fixedOnly: true,
        aiLevel: 3
      },
      {
        id: 'nb_stage_3',
        name: '第 3 关：把中心黑王逼到边线',
        desc: '黑王在棋盘中腹，先用白王居中带队、马象配合修筑三角防线把黑王压向边线！',
        tip: '白王先走到中心附近压缩黑王空间，马和象配合封锁黑王逃回中心的格子！',
        fen: '8/8/3k4/8/3K4/2B1N3/8/8 w - - 0 1',
        fixedOnly: true,
        aiLevel: 3
      },
      {
        id: 'nb_stage_4',
        name: '第 4 关：完整马象杀王挑战',
        desc: '终极挑战！支持每盘随机错位摆局，从零开始把孤王逼到与象同色的角格完成将杀！',
        tip: '三步走战略：①逼向边线 → ②若躲错角用W形赶往同色角 → ③角格精准将杀！',
        fen: '8/8/8/4k3/8/8/2B2N2/4K3 w - - 0 1',
        pieces: ['b', 'n'],
        aiLevel: 3
      }
    ]
  }
];

export const DRILL_STAGE_MAP = Object.fromEntries(
  DRILL_COURSES.flatMap((course) =>
    course.stages.map((st) => [st.id, { ...st, courseKey: course.key, courseName: course.name }])
  )
);

// ================= 对标 Lichess 截图的 4 套“将杀模式 I~IV”全拆解（共 20 种独立杀法套路！） =================

export const PATTERN_COURSES = [
  {
    key: 'mate_patterns_1',
    groupKey: 'checkmate',
    name: '将杀模式 I',
    subtitle: '识别模式 · 5 种经典杀法',
    icon: '🏹',
    accent: '#8f5bd8',
    desc: '包含底线杀、钩杀、安娜斯塔西亚杀、盲猪杀、闷宫杀 5 大必学杀法，可混刷也可单练！',
    subThemes: ['backRankMate', 'hookMate', 'anastasiaMate', 'blindSwineMate', 'smotheredMate']
  },
  {
    key: 'mate_patterns_2',
    groupKey: 'checkmate',
    name: '将杀模式 II',
    subtitle: '识别模式 · 7 种经典杀法',
    icon: '🗡️',
    accent: '#8f5bd8',
    desc: '包含双象杀、波登杀、弩弓杀、阿拉伯杀、角格杀、墨菲杀、皮尔斯伯里杀 7 大名局杀型！',
    subThemes: ['doubleBishopMate', 'bodenMate', 'balestraMate', 'arabianMate', 'cornerMate', 'morphysMate', 'pillsburysMate']
  },
  {
    key: 'mate_patterns_3',
    groupKey: 'checkmate',
    name: '将杀模式 III',
    subtitle: '识别模式 · 4 种经典杀法',
    icon: '🏰',
    accent: '#8f5bd8',
    desc: '包含歌剧院杀、鸽尾杀、燕尾杀、肩章杀 4 大中局王翼常见必杀模板！',
    subThemes: ['operaMate', 'dovetailMate', 'swallowstailMate', 'epauletteMate']
  },
  {
    key: 'mate_patterns_4',
    groupKey: 'checkmate',
    name: '将杀模式 IV',
    subtitle: '识别模式 · 4 种高阶杀法',
    icon: '🔥',
    accent: '#8f5bd8',
    desc: '包含绝杀盒、三角杀、武科维奇杀以及三步连杀综合 4 大进阶杀王阵型！',
    subThemes: ['killBoxMate', 'triangleMate', 'vukovicMate', 'mateIn3']
  }
];

export const PATTERN_COURSE_MAP = Object.fromEntries(PATTERN_COURSES.map((c) => [c.key, c]));

// ================= 4 大章节分组 =================

export const COURSE_GROUPS = [
  { key: 'checkmate', name: '将杀', subtitle: '完全对齐 Lichess：7 大将杀课程全拆解 + 一步/两步热身', accent: '#8f5bd8', icon: '👑' },
  { key: 'basic_tactics', name: '基础战术', subtitle: '每位小棋手必练的六大得分绝招', accent: '#2e7d57', icon: '⚔️' },
  { key: 'advanced_tactics', name: '进阶战术', subtitle: '巧妙配合、弃子与多步算杀', accent: '#d98218', icon: '🔥' },
  { key: 'endgame_opening', name: '残局与开局', subtitle: '兵车残局定式与四马等开局实战', accent: '#2f74a8', icon: '♟️' }
];

// ================= 39 个独立刷题专题（全部对应官方真实标签） =================

export const THEME_LIST = [
  // ---- 一、将杀：基础热身独立卡 ----
  {
    key: 'mateIn1',
    groupKey: 'checkmate',
    parentCourse: null,
    name: '一步杀',
    shortName: '一步杀',
    subtitle: '基础杀王热身',
    icon: '🎯',
    accent: '#8f5bd8',
    lichessTags: ['mateIn1'],
    desc: '走一步直接将死对方国王，最适合热身和建立信心',
    tip: '先找所有能将军的棋步，再检查对方国王是不是无路可逃、也没人能挡能吃。'
  },
  {
    key: 'mateIn2',
    groupKey: 'checkmate',
    parentCourse: null,
    name: '两步杀',
    shortName: '两步杀',
    subtitle: '两步连杀配合',
    icon: '⚡',
    accent: '#8f5bd8',
    lichessTags: ['mateIn2'],
    desc: '连续两步精彩配合将死对方，锻炼提前多算一步',
    tip: '先想第一步强迫对方怎么应，再确认第二步能不能一招将死。'
  },

  // ---- 将杀模式 I（5 种） ----
  {
    key: 'backRankMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_1',
    name: '将杀模式 I · 底线杀',
    shortName: '底线杀',
    subtitle: '车/后冲底线一击将死',
    icon: '🏰',
    accent: '#8f5bd8',
    lichessTags: ['backRankMate'],
    desc: '对方国王被自己的小兵堵在底线，车或后直冲底线一击将死',
    tip: '看到对方国王前面排着三个没动过的小兵，立刻检查底线防守够不够！'
  },
  {
    key: 'hookMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_1',
    name: '将杀模式 I · 钩杀',
    shortName: '钩杀',
    subtitle: '车、马、兵钩子阵型杀王',
    icon: '🪝',
    accent: '#8f5bd8',
    lichessTags: ['hookMate'],
    desc: '车贴近对方国王将军，小马在斜旁护着车，小兵护着马形成钩子绝杀',
    tip: '找一找自己的马和小兵能不能保住车，让车直接贴到对方国王旁边将死！'
  },
  {
    key: 'anastasiaMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_1',
    name: '将杀模式 I · 安娜斯塔西亚杀',
    shortName: '安娜杀',
    subtitle: '马锁中心 + 车贴边线封喉',
    icon: '🗡️',
    accent: '#8f5bd8',
    lichessTags: ['anastasiaMate'],
    desc: '小马牢牢锁住对方国王往中心逃的两个格子，车冲到边线直接将死',
    tip: '留意你的小马是不是正好在对方王斜旁两格封住退路，车（或弃后开线后）直接边线绝杀！'
  },
  {
    key: 'blindSwineMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_1',
    name: '将杀模式 I · 盲猪杀',
    shortName: '盲猪杀',
    subtitle: '双车七线左右夹击杀王',
    icon: '🐗',
    accent: '#8f5bd8',
    lichessTags: ['blindSwineMate'],
    desc: '两辆车冲进对方第七横线（或第二横线），像两只小猪配合把黑王逼死在底角',
    tip: '双车占领对方第七横线威力无穷，配合交替将军把对方国王赶进墙角将死！'
  },
  {
    key: 'smotheredMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_1',
    name: '将杀模式 I · 闷宫杀',
    shortName: '闷宫杀',
    subtitle: '小马隔山打牛绝技',
    icon: '🐴',
    accent: '#8f5bd8',
    lichessTags: ['smotheredMate'],
    desc: '对方国王被自己的棋子团团围住动弹不得，一匹小马跳过去直接将死',
    tip: '对方国王周围全被自己人塞满时，寻找小马跳进去将军的神奇落点！'
  },

  // ---- 将杀模式 II（7 种） ----
  {
    key: 'doubleBishopMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_2',
    name: '将杀模式 II · 双象杀',
    shortName: '双象杀',
    subtitle: '黑白双象相邻斜线将杀',
    icon: '💎',
    accent: '#8f5bd8',
    lichessTags: ['doubleBishopMate'],
    desc: '黑白两只象并排掌控相邻两条斜线，让边线上的对方国王插翅难逃',
    tip: '注意双象相邻两条平行斜线的合力封锁，往往一步就能一锤定音！'
  },
  {
    key: 'bodenMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_2',
    name: '将杀模式 II · 波登杀',
    shortName: '波登杀',
    subtitle: '双象交叉剪刀斜线绝杀',
    icon: '✂️',
    accent: '#8f5bd8',
    lichessTags: ['bodenMate'],
    desc: '两只象像一把大剪刀交叉斜线封死退路，常伴随精彩弃后开出斜线',
    tip: '寻找两只象交叉封死对方王翼或后翼斜线的精彩杀网！'
  },
  {
    key: 'balestraMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_2',
    name: '将杀模式 II · 弩弓杀',
    shortName: '弩弓杀',
    subtitle: '皇后封逃格 + 象斜线绝杀',
    icon: '🏹',
    accent: '#8f5bd8',
    lichessTags: ['balestraMate'],
    desc: '皇后像弓身封住对方国王的横向或纵向逃跑格，象像利箭斜射将死',
    tip: '看看皇后是不是把国王往两侧逃的路挡住了，用象从斜线上远远发出绝杀一箭！'
  },
  {
    key: 'arabianMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_2',
    name: '将杀模式 II · 阿拉伯杀',
    shortName: '阿拉伯杀',
    subtitle: '角格车马经典绝配',
    icon: '🌙',
    accent: '#8f5bd8',
    lichessTags: ['arabianMate'],
    desc: '对方国王被困在棋盘角落，小马保护车并封住逃生斜格，车贴角将死',
    tip: '小马站在距离角落斜向两格的位置，刚好既护车又封死对方国王唯一退路！'
  },
  {
    key: 'cornerMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_2',
    name: '将杀模式 II · 角格杀',
    shortName: '角格杀',
    subtitle: '车/后压角落 + 小马致命一跳',
    icon: '📐',
    accent: '#8f5bd8',
    lichessTags: ['cornerMate'],
    desc: '用车或后把对方国王锁死在棋盘角落，再由小马精准一跳完成将杀',
    tip: '先锁定角落里无法动弹的对方国王，再找出小马一跳就能直接将死的格子！'
  },
  {
    key: 'morphysMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_2',
    name: '将杀模式 II · 墨菲杀',
    shortName: '墨菲杀',
    subtitle: '车封半开放线 + 象斜线绝杀',
    icon: '🎩',
    accent: '#8f5bd8',
    lichessTags: ['morphysMate'],
    desc: '以棋王墨菲命名的经典杀法：车控制边线/次边线，象从远方斜线将死角格的王',
    tip: '看清对方躲在角落的王，车挡住它往外跑的路，象直接远射斜线将死！'
  },
  {
    key: 'pillsburysMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_2',
    name: '将杀模式 II · 皮尔斯伯里杀',
    shortName: '皮尔斯伯里杀',
    subtitle: '象封斜线 + 车沿纵线绝杀',
    icon: '🏛️',
    accent: '#8f5bd8',
    lichessTags: ['pillsburysMate'],
    desc: '和墨菲杀刚好互换角色：象远远锁住斜线逃生格，车冲入开放纵线将死国王',
    tip: '寻找车冲进开放纵线将军、同时己方象锁住对方国王唯一逃点的精彩配合！'
  },

  // ---- 将杀模式 III（4 种） ----
  {
    key: 'operaMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_3',
    name: '将杀模式 III · 歌剧院杀',
    shortName: '歌剧院杀',
    subtitle: '名局经典：象护车底线杀',
    icon: '🎭',
    accent: '#8f5bd8',
    lichessTags: ['operaMate'],
    desc: '源自巴黎歌剧院名局：象远远护住冲到底线的车，趁对方国王被自己小兵或棋子挡路一击将死',
    tip: '看看你的象是不是正瞄着对方底线格子，让车在象的保护下冲下去底线绝杀！'
  },
  {
    key: 'dovetailMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_3',
    name: '将杀模式 III · 鸽尾杀',
    shortName: '鸽尾杀',
    subtitle: '皇后斜贴脸，敌子堵退路',
    icon: '🕊️',
    accent: '#8f5bd8',
    lichessTags: ['dovetailMate'],
    desc: '对方国王斜后方两格被自己棋子堵住，我方皇后受保护斜贴脸直接将死',
    tip: '看到对方国王斜后方两格都被自己人堵死，找一个受保护的格子让皇后贴上去！'
  },
  {
    key: 'swallowstailMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_3',
    name: '将杀模式 III · 燕尾杀',
    shortName: '燕尾杀',
    subtitle: '皇后正贴脸，双侧后格被堵',
    icon: '🐦',
    accent: '#8f5bd8',
    lichessTags: ['swallowstailMate'],
    desc: '对方国王身后左右两格各站着自己人像燕子尾巴，我方受保护的皇后正面对脸将死',
    tip: '国王后面斜向两格像燕尾一样被堵住时，皇后在保护下正面贴脸一步将死！'
  },
  {
    key: 'epauletteMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_3',
    name: '将杀模式 III · 肩章杀',
    shortName: '肩章杀',
    subtitle: '国王左右肩膀被双车/双子堵死',
    icon: '🎖️',
    accent: '#8f5bd8',
    lichessTags: ['epauletteMate'],
    desc: '对方国王左右两侧像戴着两枚肩章一样被自己的棋子堵死，我方皇后正面一步将杀',
    tip: '对方国王左右紧挨着自己人动不了时，看看皇后能不能隔一格或正面一击将死！'
  },

  // ---- 将杀模式 IV（4 种） ----
  {
    key: 'killBoxMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_4',
    name: '将杀模式 IV · 绝杀盒',
    shortName: '绝杀盒',
    subtitle: '后车配合形成 3×3 封锁盒',
    icon: '📦',
    accent: '#8f5bd8',
    lichessTags: ['killBoxMate'],
    desc: '车和后联手把对方国王罩进一个小小的“绝杀盒”里，车在皇后保护下贴身绝杀',
    tip: '寻找皇后远距离保护车、车直接冲到对方国王身边封死全部退路的“盒式绝杀”！'
  },
  {
    key: 'triangleMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_4',
    name: '将杀模式 IV · 三角杀',
    shortName: '三角杀',
    subtitle: '后、车与敌王构成致命三角形',
    icon: '🔺',
    accent: '#8f5bd8',
    lichessTags: ['triangleMate'],
    desc: '皇后与车呈斜角互相呼应，和对方国王形成一个紧密三角形直接封杀所有退路',
    tip: '观察车和后能不能在对方国王一侧摆出互为犄角的三角形杀网！'
  },
  {
    key: 'vukovicMate',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_4',
    name: '将杀模式 IV · 武科维奇杀',
    shortName: '武科维奇杀',
    subtitle: '边线车马精妙绝杀',
    icon: '🦁',
    accent: '#8f5bd8',
    lichessTags: ['vukovicMate'],
    desc: '由著名大师武科维奇总结：车贴着对方边线王将军，受己方棋子保护，小马巧妙封住全部逃生格',
    tip: '边线车将军时，别忘了找小马看住斜前方逃跑格的精妙站位！'
  },
  {
    key: 'mateIn3',
    groupKey: 'checkmate',
    parentCourse: 'mate_patterns_4',
    name: '将杀模式 IV · 三步连杀进阶',
    shortName: '三步杀',
    subtitle: '三步强迫连杀组合训练',
    icon: '🔥',
    accent: '#8f5bd8',
    lichessTags: ['mateIn3'],
    desc: '连续三步步步紧逼的将杀组合，综合锻炼算路深度与杀王感觉',
    tip: '每一步都优先检查强迫对方只能唯一应招的将军步！'
  },

  // ---- 二、基础战术 ----
  {
    key: 'hangingPiece',
    groupKey: 'basic_tactics',
    parentCourse: null,
    name: '悬子（吃白给的棋子）',
    shortName: '悬子',
    subtitle: '基础眼力训练',
    icon: '👀',
    accent: '#2e7d57',
    lichessTags: ['hangingPiece'],
    desc: '练就火眼金睛，一眼发现对方没棋子保护的漏子直接吃掉',
    tip: '先快速扫描对方的每个棋子，找一找哪一颗孤零零没人保护！'
  },
  {
    key: 'pin',
    groupKey: 'basic_tactics',
    parentCourse: null,
    name: '牵制',
    shortName: '牵制',
    subtitle: '基础战术 · 钉死敌子',
    icon: '📌',
    accent: '#2e7d57',
    lichessTags: ['pin'],
    desc: '把对方棋子钉在一条线上，它一挪动就会暴露后面的国王或皇后',
    tip: '看看对方国王或皇后和别的棋子是不是排在同一直线或斜线上！'
  },
  {
    key: 'skewer',
    groupKey: 'basic_tactics',
    parentCourse: null,
    name: '串击',
    shortName: '串击',
    subtitle: '基础战术 · 一串二',
    icon: '🍢',
    accent: '#2e7d57',
    lichessTags: ['skewer'],
    desc: '先攻击前面的贵重棋子逼它逃跑，顺势吃掉藏在后面的棋子',
    tip: '先去将对方的王或打对方的皇后，等它被迫躲开就吃后面的大子！'
  },
  {
    key: 'fork',
    groupKey: 'basic_tactics',
    parentCourse: null,
    name: '捉双',
    shortName: '捉双',
    subtitle: '基础战术 · 一打二',
    icon: '⚔️',
    accent: '#2e7d57',
    lichessTags: ['fork'],
    desc: '一颗棋子同时攻击对方两个目标，对手顾头不顾尾必定丢子',
    tip: '特别留意小马和皇后的跳点，能同时将王又捉大子最厉害！'
  },
  {
    key: 'discoveredAttack',
    groupKey: 'basic_tactics',
    parentCourse: null,
    name: '闪击与抽将',
    shortName: '闪击抽将',
    subtitle: '基础战术 · 声东击西',
    icon: '⚡',
    accent: '#2e7d57',
    lichessTags: ['discoveredAttack'],
    desc: '移开前面挡路的棋子，让后面藏着的车、象、后突然发动突袭',
    tip: '看看自己长距离棋子前面是不是挡着自己人，移开它能同时干两件大事！'
  },
  {
    key: 'doubleCheck',
    groupKey: 'basic_tactics',
    parentCourse: null,
    name: '双将',
    shortName: '双将',
    subtitle: '基础战术 · 双重将军',
    icon: '💥',
    accent: '#2e7d57',
    lichessTags: ['doubleCheck'],
    desc: '两颗棋子同时将军，对方不能吃也不能挡，只能狼狈逃跑',
    tip: '用闪击让“动的那颗子”和“后面露出的子”同时将军，威力惊人！'
  },

  // ---- 三、进阶战术 ----
  {
    key: 'capturingDefender',
    groupKey: 'advanced_tactics',
    parentCourse: null,
    name: '消除防守',
    shortName: '消除防守',
    subtitle: '进阶战术 · 先除保镖',
    icon: '🛡️',
    accent: '#d98218',
    lichessTags: ['capturingDefender'],
    desc: '先把负责保护对方的那个守卫吃掉，再轻松吃掉失去保护的目标',
    tip: '想吃某个子但有人护着？先算算能不能先把那个保镖吃掉！'
  },
  {
    key: 'deflection',
    groupKey: 'advanced_tactics',
    parentCourse: null,
    name: '引离',
    shortName: '引离',
    subtitle: '进阶战术 · 调虎离山',
    icon: '🧲',
    accent: '#d98218',
    lichessTags: ['deflection'],
    desc: '逼迫对方的关键防守棋子离开岗位，露出破绽趁虚而入',
    tip: '对方某颗子身兼数职很忙？去攻击它，把它从防守位置赶走！'
  },
  {
    key: 'attraction',
    groupKey: 'advanced_tactics',
    parentCourse: null,
    name: '引入',
    shortName: '引入',
    subtitle: '进阶战术 · 请君入瓮',
    icon: '🪤',
    accent: '#d98218',
    lichessTags: ['attraction'],
    desc: '故意把对方的国王或大子吸引到糟糕的格子里，再发动捉双或将杀',
    tip: '想想如果对方国王被迫走到某个格子，我是不是马上就能捉双或杀王？'
  },
  {
    key: 'sacrifice',
    groupKey: 'advanced_tactics',
    parentCourse: null,
    name: '弃子战术',
    shortName: '弃子',
    subtitle: '进阶战术 · 舍小换大',
    icon: '💎',
    accent: '#d98218',
    lichessTags: ['sacrifice'],
    desc: '勇敢放弃一颗棋子打开进攻大门，换回更大的子力或直接将杀',
    tip: '别舍不得大子，只要算清后面能将杀或赚更多，就大胆弃子！'
  },
  {
    key: 'trappedPiece',
    groupKey: 'advanced_tactics',
    parentCourse: null,
    name: '受困子力',
    shortName: '受困子力',
    subtitle: '进阶战术 · 瓮中捉鳖',
    icon: '🕸️',
    accent: '#d98218',
    lichessTags: ['trappedPiece'],
    desc: '发现对方无路可逃的被困棋子，布下天罗地网把它抓起来',
    tip: '看看对方哪颗象、马或皇后深入腹地、格子都被堵死逃不回去了！'
  },
  {
    key: 'clearance',
    groupKey: 'advanced_tactics',
    parentCourse: null,
    name: '腾挪',
    shortName: '腾挪',
    subtitle: '进阶战术 · 让出通道',
    icon: '🚪',
    accent: '#d98218',
    lichessTags: ['clearance'],
    desc: '主动把挡路的己方棋子移开，给后面的主力腾出格子或进攻线路',
    tip: '是不是有一颗自己的棋子正好挡住了致命一击的路线？把它让开！'
  },
  {
    key: 'promotion',
    groupKey: 'advanced_tactics',
    parentCourse: null,
    name: '兵升变战术',
    shortName: '兵升变',
    subtitle: '进阶战术 · 小兵变后',
    icon: '👸',
    accent: '#d98218',
    lichessTags: ['promotion', 'advancedPawn'],
    desc: '护送深入敌阵的小兵冲过最后防线，变身皇后一锤定音',
    tip: '算一算怎么帮最靠前的通路小兵扫清障碍冲到底线变皇后！'
  },

  // ---- 四、残局与开局 ----
  {
    key: 'pawnEndgame',
    groupKey: 'endgame_opening',
    parentCourse: null,
    name: '兵残局',
    shortName: '兵残局',
    subtitle: '关键格、对王与小兵赛跑',
    icon: '♙',
    accent: '#2f74a8',
    lichessTags: ['pawnEndgame'],
    desc: '学习国王带路、抢占关键格与算清小兵升变步数',
    tip: '兵残局里国王就是最强战士，勇敢冲到小兵前面去开路！'
  },
  {
    key: 'rookEndgame',
    groupKey: 'endgame_opening',
    parentCourse: null,
    name: '车残局',
    shortName: '车残局',
    subtitle: '最常见的实战残局技巧',
    icon: '♖',
    accent: '#2f74a8',
    lichessTags: ['rookEndgame'],
    desc: '掌握车在通路兵背后推车、切王与七线进攻的实用技巧',
    tip: '车要保持活跃！把车放在通路兵后面或者切断对方国王的路线！'
  },
  {
    key: 'endgame',
    groupKey: 'endgame_opening',
    parentCourse: null,
    name: '综合残局',
    shortName: '综合残局',
    subtitle: '后残局与轻子残局',
    icon: '♟️',
    accent: '#2f74a8',
    lichessTags: ['queenEndgame', 'bishopEndgame', 'knightEndgame', 'endgame'],
    desc: '综合训练残局阶段的子力配合、保兵与绝杀算路',
    tip: '残局子力少，每一步都要精打细算，防止被对方偷袭或逼和！'
  },
  {
    key: 'opening',
    groupKey: 'endgame_opening',
    parentCourse: null,
    name: '开局实战（含四马开局）',
    shortName: '开局实战',
    subtitle: '经典开局出子与防陷阱',
    icon: '🐴',
    accent: '#2f74a8',
    lichessTags: ['opening'],
    desc: '开局阶段（含四马开局等经典开局）的常见战术机会与防丢子',
    tip: '开局要抢占中心、快出马象、早做王车易位，同时警惕对方偷袭 f7/f2 格！'
  }
];

export const THEME_MAP = Object.fromEntries(THEME_LIST.map((item) => [item.key, item]));

export const THEME_PRIORITY = [
  'balestraMate',
  'vukovicMate',
  'doubleBishopMate',
  'bodenMate',
  'dovetailMate',
  'killBoxMate',
  'blindSwineMate',
  'triangleMate',
  'morphysMate',
  'arabianMate',
  'anastasiaMate',
  'swallowstailMate',
  'hookMate',
  'cornerMate',
  'epauletteMate',
  'smotheredMate',
  'operaMate',
  'pillsburysMate',
  'backRankMate',
  'mateIn1',
  'mateIn2',
  'mateIn3',
  'doubleCheck',
  'fork',
  'pin',
  'skewer',
  'discoveredAttack',
  'capturingDefender',
  'deflection',
  'attraction',
  'trappedPiece',
  'clearance',
  'promotion',
  'sacrifice',
  'hangingPiece',
  'pawnEndgame',
  'rookEndgame',
  'endgame',
  'opening'
];

export function expandThemeKeys(themeParam = 'all') {
  if (!themeParam || themeParam === 'all') return null;
  if (themeParam.startsWith('pattern:')) {
    const courseKey = themeParam.slice('pattern:'.length);
    const course = PATTERN_COURSE_MAP[courseKey];
    if (course && Array.isArray(course.subThemes)) return course.subThemes;
  }
  if (PATTERN_COURSE_MAP[themeParam]) {
    return PATTERN_COURSE_MAP[themeParam].subThemes;
  }
  return [themeParam];
}

export function extractMatchedThemes(themesStr = '') {
  const tagSet = new Set(String(themesStr).split(/\s+/).filter(Boolean));
  return THEME_PRIORITY.filter((themeKey) => {
    const def = THEME_MAP[themeKey];
    if (!def || !Array.isArray(def.lichessTags)) return false;
    return def.lichessTags.some((rawTag) => tagSet.has(rawTag));
  });
}

export const DIFFICULTY_LEVELS = [
  { key: 'all', name: '全部难度', min: 300, max: 3000 },
  { key: 'beginner', name: '启蒙入门（简单）', min: 300, max: 950 },
  { key: 'elementary', name: '稳步进阶（适中）', min: 951, max: 1250 },
  { key: 'challenge', name: '小小高手（偏难）', min: 1251, max: 1600 },
  { key: 'master', name: '超级挑战（困难）', min: 1601, max: 3000 }
];

export const AI_LEVELS = [
  { level: 1, name: '1级 · 萌新小熊', desc: '走棋温和，偶尔会露破绽，最适合练信心' },
  { level: 2, name: '2级 · 启蒙小兔', desc: '会基本吃子和保护，适合练习捉双与一步杀' },
  { level: 3, name: '3级 · 进阶小狐', desc: '懂得抢占中心和战术反击，适合稳步提升' },
  { level: 4, name: '4级 · 聪明小豹', desc: '会运用四马开局等定式，计算更有条理' },
  { level: 5, name: '5级 · 棋艺小狮', desc: '步步紧逼、擅长捉漏，适合挑战自我' }
];

export const GAME_MODES = [
  {
    key: 'standard',
    name: '标准人机对弈',
    icon: '♟️',
    desc: '从标准开局完整下一盘',
    fen: null,
    recommendedColor: 'w'
  },
  {
    key: 'four_knights',
    name: '四马开局实战',
    icon: '🐴',
    desc: '从经典四马开局起手，练习开局后如何进攻',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 4',
    recommendedColor: 'w'
  },
  {
    key: 'two_rooks_mate',
    name: '双车杀王特训',
    icon: '🏰',
    desc: '白方双车对黑方单王，用“割草机”把黑王逼到底线将死',
    fen: '4k3/8/8/8/8/8/R6R/4K3 w - - 0 1',
    recommendedColor: 'w'
  },
  {
    key: 'queen_mate',
    name: '单后杀王特训',
    icon: '👸',
    desc: '白方单后加王对黑方单王，王后配合将死，注意别逼和哦',
    fen: '4k3/8/8/8/8/8/3Q4/4K3 w - - 0 1',
    recommendedColor: 'w'
  }
];

export const DEFAULT_CHESS_PLAN = [
  {
    id: 'plan-drill-r',
    type: 'drill',
    stageId: 'r_mate',
    title: '棋子将杀 I：单车杀王',
    target: 1
  },
  {
    id: 'plan-drill-qr',
    type: 'drill',
    stageId: 'qr_mate',
    title: '棋子将杀 I：后车错位杀王',
    target: 1
  },
  {
    id: 'plan-mate1',
    type: 'puzzle',
    theme: 'mateIn1',
    title: '一步杀热身练习',
    target: 5,
    difficulty: 'beginner'
  }
];
