import { AchievementId, PresetChatId, RoleId, SupportedLanguage, ThemeId } from '@rrpc/shared';

export const ALL_ROLE_TRANSLATIONS: Record<SupportedLanguage, Record<RoleId, string>> = {
  en: {
    RAJA: 'Raja',
    RANI: 'Rani',
    MANTRI: 'Mantri',
    SENAPATI: 'Senapati',
    VAIDYA: 'Vaidya',
    POLICE: 'Police',
    SEVAK: 'Sevak',
    CHOR: 'Chor',
  },
  te: {
    RAJA: 'రాజా',
    RANI: 'రాణి',
    MANTRI: 'మంత్రి',
    SENAPATI: 'సేనాపతి',
    VAIDYA: 'వైద్యుడు',
    POLICE: 'పోలీసు',
    SEVAK: 'సేవకుడు',
    CHOR: 'దొంగ',
  },
  hi: {
    RAJA: 'राजा',
    RANI: 'रानी',
    MANTRI: 'मंत्री',
    SENAPATI: 'सेनापति',
    VAIDYA: 'वैद्य',
    POLICE: 'पुलिस',
    SEVAK: 'सेवक',
    CHOR: 'चोर',
  },
};

export interface TranslationPack {
  appTitle: string;
  appSubtitle: string;
  tapToStart: string;
  tapToStartSub: string;
  createRoom: string;
  joinRoom: string;
  practiceSolo: string;
  howToPlayTab: string;
  settingsTab: string;
  yourName: string;
  namePlaceholder: string;
  chooseAvatar: string;
  chooseColor: string;
  roomCode: string;
  roomCodePlaceholder: string;
  playersCount: string;
  roundsCount: string;
  createBtn: string;
  joinBtn: string;
  practiceBtn: string;
  practiceDesc: string;
  lobbyTitle: string;
  shareInvite: string;
  lanShareLabel: string;
  copyLink: string;
  copied: string;
  fillBots: string;
  startGame: string;
  waitingForPlayers: string;
  waitingForHost: string;
  leaveRoom: string;
  roundLabel: string;
  shufflingTitle: string;
  shufflingDesc: string;
  yourParchi: string;
  tapToReveal: string;
  hideChit: string;
  showChit: string;
  rajaAnnounced: string;
  policeAnnounced: string;
  policeHuntTitle: string;
  policeYouPick: string;
  waitingPolicePick: string;
  guessSheetTitle: string;
  arrestBtn: string;
  safeRole: string;
  suspenseTitle: string;
  suspenseDesc: string;
  chorCaught: string;
  chorEscaped: string;
  caughtStamp: string;
  escapedStamp: string;
  timedOutNote: string;
  roundMvp: string;
  clutchCatch: string;
  greatEscape: string;
  nextRound: string;
  viewFinalPodium: string;
  leaderboard: string;
  finalPodiumTitle: string;
  playAgainSameRoom: string;
  waitingHostPlayAgain: string;
  downloadCard: string;
  copySummary: string;
  muteSound: string;
  unmuteSound: string;
  musicOn: string;
  musicOff: string;
  musicVolumeLabel: string;
  effectsVolumeLabel: string;
  hapticsLabel: string;
  reduceMotion: string;
  themeLabel: string;
  installApp: string;
  hostBadge: string;
  botBadge: string;
  offlineBadge: string;
  youBadge: string;
  pointsSuffix: string;
  quickChat: string;
  typedChatPlaceholder: string;
  sendBtn: string;
  typedChatOn: string;
  typedChatOff: string;
  typedChatDisabledNote: string;
  mutePlayer: string;
  unmutePlayer: string;
  howToPlay: string;
  rulesSummary: string;
  guideSteps: Array<{ icon: string; title: string; desc: string }>;
  scoringRuleBox: string;
  closeLabel: string;
  loadingTipLabel: string;
  tips: string[];
  themes: Record<ThemeId, string>;
  roles: Record<RoleId, string>;
  chat: Record<PresetChatId, string>;
  achievements: Record<AchievementId, { title: string; desc: string }>;
}

export const TRANSLATIONS: Record<SupportedLanguage, TranslationPack> = {
  en: {
    appTitle: 'Raja Rani Chit',
    appSubtitle: 'Royal Court Arcade • Parchi Chit Game',
    tapToStart: 'Tap to Start',
    tapToStartSub: 'Enter the Royal Darbar with music & sound',
    createRoom: 'Create Room',
    joinRoom: 'Join Room',
    practiceSolo: 'Practice vs Bots',
    howToPlayTab: 'How to Play',
    settingsTab: 'Settings',
    yourName: 'Your Name',
    namePlaceholder: 'Enter name (2-20 chars)',
    chooseAvatar: 'Choose Avatar',
    chooseColor: 'Avatar Colour',
    roomCode: 'Room Code',
    roomCodePlaceholder: '6-char code',
    playersCount: 'Players',
    roundsCount: 'Rounds',
    createBtn: 'Create Court Room',
    joinBtn: 'Join Court',
    practiceBtn: 'Start Solo Practice',
    practiceDesc: 'Play instantly against AI bots with full animations and scoring.',
    lobbyTitle: 'Royal Darbar Lobby',
    shareInvite: 'Share Code & QR',
    lanShareLabel: 'Local Wi-Fi Link (same network)',
    copyLink: 'Copy Invite Link',
    copied: 'Copied!',
    fillBots: 'Fill Empty Seats with Bots',
    startGame: 'Deal Chits & Start',
    waitingForPlayers: 'Waiting for more players to take their seats...',
    waitingForHost: 'Waiting for host to start the game...',
    leaveRoom: 'Leave',
    roundLabel: 'Round',
    shufflingTitle: 'Shuffling the Royal Parchis...',
    shufflingDesc: 'Chits are flying to every seat!',
    yourParchi: 'Your Secret Parchi',
    tapToReveal: 'Tap to Unfold Chit',
    hideChit: 'Hide Chit',
    showChit: 'Peek Chit',
    rajaAnnounced: 'The Raja claims the throne!',
    policeAnnounced: 'Spotlight on the Police!',
    policeHuntTitle: 'Spot the Chor!',
    policeYouPick: 'You are the Police! Pick the Chor before 30s ends:',
    waitingPolicePick: 'Police is scanning the court for the Chor...',
    guessSheetTitle: 'Tap a suspect to accuse as Chor',
    arrestBtn: 'Accuse',
    safeRole: 'Revealed',
    suspenseTitle: 'The Court Holds Its Breath...',
    suspenseDesc: 'Drum roll... Is the accused truly the Chor?',
    chorCaught: 'Caught Red-Handed!',
    chorEscaped: 'The Chor Escaped!',
    caughtStamp: 'CAUGHT!',
    escapedStamp: 'ESCAPED!',
    timedOutNote: 'Time ran out! The Chor slipped into the shadows.',
    roundMvp: 'Round MVP',
    clutchCatch: 'Sharp Detective',
    greatEscape: 'Master of Disguise',
    nextRound: 'Deal Next Round',
    viewFinalPodium: 'Reveal Final Podium',
    leaderboard: 'Royal Standings',
    finalPodiumTitle: 'Grand Darbar Winners',
    playAgainSameRoom: 'Play Again',
    waitingHostPlayAgain: 'Waiting for host to start a rematch...',
    downloadCard: 'Share Result Card',
    copySummary: 'Copy Scoreboard',
    muteSound: 'Mute Audio',
    unmuteSound: 'Unmute Audio',
    musicOn: 'Music On',
    musicOff: 'Music Off',
    musicVolumeLabel: 'Music Volume',
    effectsVolumeLabel: 'Effects Volume',
    hapticsLabel: 'Mobile Vibration (Haptics)',
    reduceMotion: 'Reduce Motion',
    themeLabel: 'Court Theme',
    installApp: 'Add to Home Screen',
    hostBadge: 'Host',
    botBadge: 'Bot',
    offlineBadge: 'Offline',
    youBadge: 'You',
    pointsSuffix: 'pts',
    quickChat: 'Court Chat',
    typedChatPlaceholder: 'Type a message (max 120 chars)...',
    sendBtn: 'Send',
    typedChatOn: 'Typed Chat: On',
    typedChatOff: 'Typed Chat: Off',
    typedChatDisabledNote: 'Quick phrases only (host disabled typed chat)',
    mutePlayer: 'Mute player',
    unmutePlayer: 'Unmute player',
    howToPlay: 'Court Rules',
    rulesSummary:
      'Every round, folded paper chits are shuffled and dealt secretly. Only the Police reveals themselves under the spotlight—even Raja stays hidden! Police gets 30 seconds to catch the Chor (+500 pts). If Police misses or time runs out, the Chor steals the 500 pts!',
    guideSteps: [
      {
        icon: '📜',
        title: '1. Get Your Secret Parchi',
        desc: 'Each round, chits are shuffled and dealt privately. Tap your chit to peek at your role—never show others!',
      },
      {
        icon: '🚨',
        title: '2. Only Police Reveals',
        desc: 'Only the Police (500 pts) steps into the spotlight. Raja and every other chit stay completely hidden!',
      },
      {
        icon: '🕵️',
        title: '3. 30-Second Detective Hunt',
        desc: 'Police has 30s to spot who holds the Chor chit (0 pts) and accuse them. Watch reactions and chat clues!',
      },
      {
        icon: '🏆',
        title: '4. Score & Crown Winners',
        desc: 'Correct catch = Police +500, Chor 0. Wrong guess or timeout = Police 0, Chor steals +500! Highest total wins.',
      },
    ],
    scoringRuleBox:
      'Tip for beginners: Raja, Rani, Mantri, Senapati, Vaidya & Sevak always keep their role points—only Police and Chor battle for the 500 pts!',
    closeLabel: 'Got it!',
    loadingTipLabel: 'Court Tip',
    tips: [
      'Tap your Parchi chit anytime to peek or fold it away from nearby players.',
      'Watch who sends nervous reactions when the Police spotlight turns on!',
      'In the final 10 seconds, the music shifts into tense mode with countdown beeps.',
      'Switch between Classic Parchi, Neon Royal, and Dark Mode in Settings.',
    ],
    themes: {
      parchi: 'Classic Parchi',
      neon: 'Neon Royal',
      dark: 'Dark Mode',
    },
    roles: ALL_ROLE_TRANSLATIONS.en,
    chat: {
      ITS_YOU: "It's you!",
      NOT_ME: 'Not me!',
      TRUST_ME: 'Trust me',
      SUSPICIOUS: 'Hmm suspicious',
      GOOD_GUESS: 'Good guess!',
      NICE_ROUND: 'Nice round!',
      NAMASTE: 'Namaste everyone!',
      GG: 'Well played!',
    },
    achievements: {
      MASTER_DETECTIVE: { title: 'Master Detective', desc: 'Sharp Police instincts' },
      SLIPPERY_CHOR: { title: 'Slippery Chor', desc: 'Outsmarted the Police' },
      LUCKY_RAJA: { title: 'Lucky Raja', desc: 'Ruled the throne 2+ times' },
    },
  },
  te: {
    appTitle: 'రాజా రాణి చిట్',
    appSubtitle: 'మన చిన్ననాటి చీటీల ఆట',
    tapToStart: 'ప్రారంభించడానికి నొక్కండి',
    tapToStartSub: 'సంగీతం & సౌండ్‌లతో రాజ దర్బార్‌లోకి ప్రవేశించండి',
    createRoom: 'కొత్త గది',
    joinRoom: 'చేరండి',
    practiceSolo: 'బాట్‌లతో ప్రాక్టీస్',
    howToPlayTab: 'నియమాలు',
    settingsTab: 'సెట్టింగ్స్',
    yourName: 'మీ పేరు',
    namePlaceholder: 'పేరు నమోదు చేయండి (2-20)',
    chooseAvatar: 'అవతార్ ఎంచుకోండి',
    chooseColor: 'రంగు',
    roomCode: 'రూమ్ కోడ్',
    roomCodePlaceholder: '6-అక్షరాల కోడ్',
    playersCount: 'ఆటగాళ్ళు',
    roundsCount: 'రౌండ్లు',
    createBtn: 'గది సృష్టించండి',
    joinBtn: 'చేరండి',
    practiceBtn: 'బాట్‌లతో ఆడండి',
    practiceDesc: 'AI బాట్‌లతో వెంటనే ప్రాక్టీస్ ఆట ఆడండి.',
    lobbyTitle: 'రాజ దర్బార్ లాబీ',
    shareInvite: 'కోడ్ & QR షేర్',
    lanShareLabel: 'లోకల్ Wi-Fi లింక్',
    copyLink: 'లింక్ కాపీ చేయండి',
    copied: 'కాపీ అయింది!',
    fillBots: 'ఖాళీ స్థానాలను బాట్‌లతో నింపండి',
    startGame: 'చీటీలు వేసి ఆట ప్రారంభించండి',
    waitingForPlayers: 'మిగతా ఆటగాళ్ళ కోసం వేచి చూస్తున్నాము...',
    waitingForHost: 'హోస్ట్ ఆటను ప్రారంభించే వరకు వేచి ఉండండి...',
    leaveRoom: 'బయటకు',
    roundLabel: 'రౌండ్',
    shufflingTitle: 'చీటీలు కలుపుతున్నాము...',
    shufflingDesc: 'అందరికీ చీటీలు పంచబడుతున్నాయి!',
    yourParchi: 'మీ రహస్య చీటీ',
    tapToReveal: 'చీటీ తెరవడానికి నొక్కండి',
    hideChit: 'దాచండి',
    showChit: 'చూడండి',
    rajaAnnounced: 'రాజా సింహాసనాన్ని అధిరోహించారు!',
    policeAnnounced: 'పోలీసు విచారణకు సిద్ధమయ్యారు!',
    policeHuntTitle: 'దొంగను పట్టుకోండి!',
    policeYouPick: 'మీరే పోలీసు! 30 సెకన్లలో దొంగను గుర్తించండి:',
    waitingPolicePick: 'పోలీసు దొంగ కోసం వెతుకుతున్నారు...',
    guessSheetTitle: 'దొంగ అని అనుమానించే వారిని నొక్కండి',
    arrestBtn: 'పట్టుకో',
    safeRole: 'బయటపడింది',
    suspenseTitle: 'ఉత్కంఠభరిత క్షణం...',
    suspenseDesc: 'డ్రమ్ రోల్... నిజమైన దొంగ ఎవరు?',
    chorCaught: 'దొంగ దొరికిపోయాడు!',
    chorEscaped: 'దొంగ తప్పించుకున్నాడు!',
    caughtStamp: 'దొరికాడు!',
    escapedStamp: 'తప్పించుకున్నాడు!',
    timedOutNote: 'సమయం ముగిసింది! దొంగ చీకట్లో జారుకున్నాడు.',
    roundMvp: 'రౌండ్ MVP',
    clutchCatch: 'చాకచక్య పోలీసు',
    greatEscape: 'మాయావి దొంగ',
    nextRound: 'తదుపరి రౌండ్',
    viewFinalPodium: 'విజేతలను ప్రకటించండి',
    leaderboard: 'పాయింట్ల పట్టిక',
    finalPodiumTitle: 'మహా దర్బార్ విజేతలు',
    playAgainSameRoom: 'మళ్ళీ ఆడండి',
    waitingHostPlayAgain: 'హోస్ట్ మళ్ళీ ప్రారంభించే వరకు వేచి ఉండండి...',
    downloadCard: 'కార్డ్ షేర్ చేయండి',
    copySummary: 'స్కోర్ కాపీ చేయండి',
    muteSound: 'సౌండ్ ఆఫ్',
    unmuteSound: 'సౌండ్ ఆన్',
    musicOn: 'సంగీతం ఆన్',
    musicOff: 'సంగీతం ఆఫ్',
    musicVolumeLabel: 'సంగీతం వాల్యూమ్',
    effectsVolumeLabel: 'సౌండ్ ఎఫెక్ట్స్ వాల్యూమ్',
    hapticsLabel: 'వైబ్రేషన్ (Haptics)',
    reduceMotion: 'యానిమేషన్ తగ్గించు',
    themeLabel: 'థీమ్',
    installApp: 'యాప్ ఇన్‌స్టాల్ చేయండి',
    hostBadge: 'హోస్ట్',
    botBadge: 'బాట్',
    offlineBadge: 'ఆఫ్‌లైన్',
    youBadge: 'మీరు',
    pointsSuffix: 'పాయింట్లు',
    quickChat: 'దర్బార్ చాట్',
    typedChatPlaceholder: 'సందేశం టైప్ చేయండి (120)...',
    sendBtn: 'పంపు',
    typedChatOn: 'టైప్ చాట్: ఆన్',
    typedChatOff: 'టైప్ చాట్: ఆఫ్',
    typedChatDisabledNote: 'త్వరిత మాటలు మాత్రమే (హోస్ట్ టైపింగ్ ఆపివేశారు)',
    mutePlayer: 'మ్యూట్ చేయండి',
    unmutePlayer: 'అన్‌మ్యూట్ చేయండి',
    howToPlay: 'ఆట నియమాలు',
    rulesSummary:
      'ప్రతి రౌండ్‌లో చీటీలు రహస్యంగా పంచబడతాయి. కేవలం పోలీసు మాత్రమే బయటపడతారు—రాజాతో సహా మిగతా అందరి చీటీలు రహస్యంగా ఉంటాయి! పోలీసు 30 సెకన్లలో దొంగను పట్టుకుంటే 500 పాయింట్లు, తప్పితే ఆ 500 దొంగకు వస్తాయి!',
    guideSteps: [
      {
        icon: '📜',
        title: '1. మీ రహస్య చీటీ చూడండి',
        desc: 'ప్రతి రౌండ్‌లో చీటీలు పంచబడతాయి. మీ చీటీని నొక్కి మీ పాత్రను చూడండి—ఇతరులకు చూపించకండి!',
      },
      {
        icon: '🚨',
        title: '2. పోలీసు మాత్రమే ప్రకటన',
        desc: 'కేవలం పోలీసు (500 పాయింట్లు) మాత్రమే అందరికీ కనిపిస్తారు. రాజా సహా మిగతా అందరి చీటీలు దాగి ఉంటాయి!',
      },
      {
        icon: '🕵️',
        title: '3. 30 సెకన్ల దొంగ వేట',
        desc: 'పోలీసు 30 సెకన్లలో దొంగ ఎవరో గుర్తించాలి. ఎమోజీలు, చాట్‌తో గమనించి సరైన వారిని పట్టుకోండి!',
      },
      {
        icon: '🏆',
        title: '4. పాయింట్లు & విజేతలు',
        desc: 'సరైన పట్టు = పోలీసు +500, దొంగ 0. తప్పితే లేదా సమయం ముగిస్తే దొంగ +500! చివరలో అత్యధిక పాయింట్లు గెలిచినవారు విజేతలు.',
      },
    ],
    scoringRuleBox:
      'కొత్తవారికి సూచన: రాజా, రాణి, మంత్రి, సేనాపతి, వైద్యుడు, సేవకుడు తమ పాయింట్లు ఎప్పుడూ పొందుతారు—500 పాయింట్ల పోటీ పోలీసు & దొంగ మధ్యే!',
    closeLabel: 'అర్థమైంది!',
    loadingTipLabel: 'చిట్కా',
    tips: [
      'పక్కవారు చూడకుండా మీ చీటీని ఎప్పుడైనా మడత పెట్టవచ్చు.',
      'పోలీసు వచ్చినప్పుడు ఎవరు కంగారుపడుతున్నారో గమనించండి!',
      'చివరి 10 సెకన్లలో టెన్షన్ సంగీతం వేగంగా వస్తుంది.',
      'సెట్టింగ్స్‌లో Classic Parchi, Neon Royal, Dark Mode మార్చుకోవచ్చు.',
    ],
    themes: {
      parchi: 'క్లాసిక్ పర్చి',
      neon: 'నియాన్ రాయల్',
      dark: 'డార్క్ మోడ్',
    },
    roles: ALL_ROLE_TRANSLATIONS.te,
    chat: {
      ITS_YOU: 'నువ్వే దొంగ!',
      NOT_ME: 'నేను కాదు!',
      TRUST_ME: 'నన్ను నమ్మండి',
      SUSPICIOUS: 'అనుమానాస్పదంగా ఉంది',
      GOOD_GUESS: 'సూపర్ గెస్!',
      NICE_ROUND: 'మంచి రౌండ్!',
      NAMASTE: 'అందరికీ నమస్కారం!',
      GG: 'చాలా బాగా ఆడారు!',
    },
    achievements: {
      MASTER_DETECTIVE: { title: 'మాస్టర్ డిటెక్టివ్', desc: 'అద్భుతమైన పోలీసు దృష్టి' },
      SLIPPERY_CHOR: { title: 'మాయావి దొంగ', desc: 'పోలీసును మోసం చేశాడు' },
      LUCKY_RAJA: { title: 'అదృష్ట రాజా', desc: '2+ సార్లు రాజా అయ్యారు' },
    },
  },
  hi: {
    appTitle: 'राजा रानी चिट',
    appSubtitle: 'बचपन की यादों वाला शाही पर्ची खेल',
    tapToStart: 'शुरू करने के लिए टैप करें',
    tapToStartSub: 'संगीत और ध्वनि के साथ शाही दरबार में प्रवेश करें',
    createRoom: 'कमरा बनाएं',
    joinRoom: 'जुड़ें',
    practiceSolo: 'बॉट्स अभ्यास',
    howToPlayTab: 'नियम',
    settingsTab: 'सेटिंग्स',
    yourName: 'आपका नाम',
    namePlaceholder: 'नाम लिखें (2-20 अक्षर)',
    chooseAvatar: 'अवतार चुनें',
    chooseColor: 'रंग',
    roomCode: 'रूम कोड',
    roomCodePlaceholder: '6-अक्षर का कोड',
    playersCount: 'खिलाड़ी',
    roundsCount: 'राउंड',
    createBtn: 'दरबार बनाएं',
    joinBtn: 'दरबार में जुड़ें',
    practiceBtn: 'बॉट्स के साथ खेलें',
    practiceDesc: 'AI बॉट्स के खिलाफ तुरंत अभ्यास करें।',
    lobbyTitle: 'शाही दरबार लॉबी',
    shareInvite: 'कोड और QR शेयर करें',
    lanShareLabel: 'लोकल Wi-Fi लिंक',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया!',
    fillBots: 'खाली सीटों पर बॉट भरें',
    startGame: 'पर्चियाँ बाँटें और शुरू करें',
    waitingForPlayers: 'अन्य खिलाड़ियों के जुड़ने की प्रतीक्षा...',
    waitingForHost: 'होस्ट द्वारा शुरू करने की प्रतीक्षा...',
    leaveRoom: 'बाहर',
    roundLabel: 'राउंड',
    shufflingTitle: 'शाही पर्चियाँ फेंटी जा रही हैं...',
    shufflingDesc: 'हर खिलाड़ी के पास पर्ची उड़कर जा रही है!',
    yourParchi: 'आपकी गुप्त पर्ची',
    tapToReveal: 'पर्ची खोलने के लिए टैप करें',
    hideChit: 'छिपाएं',
    showChit: 'देखें',
    rajaAnnounced: 'राजा सिंहासन पर विराजमान हुए!',
    policeAnnounced: 'पुलिस पर स्पॉटलाइट!',
    policeHuntTitle: 'चोर को पहचानो!',
    policeYouPick: 'आप पुलिस हैं! 30 सेकंड में चोर को चुनें:',
    waitingPolicePick: 'पुलिस चोर की तलाश कर रही है...',
    guessSheetTitle: 'चोर पर शक हो तो टैप करें',
    arrestBtn: 'पकड़ो',
    safeRole: 'प्रकट',
    suspenseTitle: 'दरबार की धड़कनें तेज...',
    suspenseDesc: 'ड्रम रोल... क्या यही असली चोर है?',
    chorCaught: 'चोर रंगे हाथों पकड़ा गया!',
    chorEscaped: 'चोर बच निकला!',
    caughtStamp: 'पकड़ा गया!',
    escapedStamp: 'बच निकला!',
    timedOutNote: 'समय समाप्त! चोर अंधेरे में भाग गया।',
    roundMvp: 'राउंड MVP',
    clutchCatch: 'तेजतर्रार पुलिस',
    greatEscape: 'शातिर चोर',
    nextRound: 'अगला राउंड',
    viewFinalPodium: 'विजेता घोषित करें',
    leaderboard: 'अंक तालिका',
    finalPodiumTitle: 'महा दरबार विजेता',
    playAgainSameRoom: 'फिर से खेलें',
    waitingHostPlayAgain: 'होस्ट के रीमैच शुरू करने की प्रतीक्षा...',
    downloadCard: 'रिजल्ट कार्ड शेयर करें',
    copySummary: 'स्कोर कॉपी करें',
    muteSound: 'आवाज़ बंद',
    unmuteSound: 'आवाज़ चालू',
    musicOn: 'संगीत चालू',
    musicOff: 'संगीत बंद',
    musicVolumeLabel: 'संगीत वॉल्यूम',
    effectsVolumeLabel: 'इफेक्ट्स वॉल्यूम',
    hapticsLabel: 'मोबाइल वाइब्रेशन',
    reduceMotion: 'एनीमेशन कम करें',
    themeLabel: 'दरबार थीम',
    installApp: 'ऐप इंस्टॉल करें',
    hostBadge: 'होस्ट',
    botBadge: 'बॉट',
    offlineBadge: 'ऑफ़लाइन',
    youBadge: 'आप',
    pointsSuffix: 'अंक',
    quickChat: 'दरबार चैट',
    typedChatPlaceholder: 'संदेश लिखें (अधिकतम 120)...',
    sendBtn: 'भेजें',
    typedChatOn: 'टाइप चैट: चालू',
    typedChatOff: 'टाइप चैट: बंद',
    typedChatDisabledNote: 'केवल त्वरित संदेश (होस्ट ने टाइपिंग बंद की है)',
    mutePlayer: 'म्यूट करें',
    unmutePlayer: 'अनम्यूट करें',
    howToPlay: 'खेल के नियम',
    rulesSummary:
      'हर राउंड में पर्चियाँ गुप्त रूप से बाँटी जाती हैं। सिर्फ पुलिस सबके सामने आती है—राजा समेत बाकी सभी पर्चियाँ छुपी रहती हैं! पुलिस के पास चोर पकड़ने के लिए 30 सेकंड होते हैं (+500 अंक), वरना चोर 500 अंक ले जाता है!',
    guideSteps: [
      {
        icon: '📜',
        title: '1. अपनी गुप्त पर्ची देखें',
        desc: 'हर राउंड में पर्चियाँ बाँटी जाती हैं। अपनी पर्ची टैप करके रोल देखें—दूसरों से छिपाकर रखें!',
      },
      {
        icon: '🚨',
        title: '2. सिर्फ पुलिस प्रकट होती है',
        desc: 'केवल पुलिस (500 अंक) सबके सामने आती है। राजा और बाकी सभी खिलाड़ियों की पर्चियाँ पूरी तरह गुप्त रहती हैं!',
      },
      {
        icon: '🕵️',
        title: '3. 30 सेकंड की चोर खोज',
        desc: 'पुलिस के पास 30 सेकंड हैं असली चोर (0 अंक) को पहचानने के लिए। इमोजी और चैट पर ध्यान दें!',
      },
      {
        icon: '🏆',
        title: '4. स्कोर और विजेता पोडियम',
        desc: 'सही पकड़ = पुलिस +500, चोर 0। गलत या टाइमआउट = पुलिस 0, चोर +500! सभी राउंड के बाद टॉप 3 पोडियम पर आते हैं।',
      },
    ],
    scoringRuleBox:
      'नए खिलाड़ियों के लिए टिप: राजा, रानी, मंत्री, सेनापति, वैद्य और सेवक को हमेशा अपने रोल के अंक मिलते हैं—500 अंकों की जंग सिर्फ पुलिस और चोर के बीच होती है!',
    closeLabel: 'समझ गया!',
    loadingTipLabel: 'दरबार टिप',
    tips: [
      'आस-पास के लोगों से बचाने के लिए अपनी पर्ची कभी भी छिपा सकते हैं।',
      'पुलिस आते ही सबसे ज़्यादा घबराने वाले खिलाड़ी पर नज़र रखें!',
      'आखिरी 10 सेकंड में टेंशन संगीत और बीप शुरू हो जाते हैं।',
      'सेटिंग्स में Classic Parchi, Neon Royal और Dark Mode बदलें।',
    ],
    themes: {
      parchi: 'क्लासिक पर्ची',
      neon: 'नियॉन रॉयल',
      dark: 'डार्क मोड',
    },
    roles: ALL_ROLE_TRANSLATIONS.hi,
    chat: {
      ITS_YOU: 'तुम ही हो!',
      NOT_ME: 'मैं नहीं!',
      TRUST_ME: 'भरोसा करो',
      SUSPICIOUS: 'बहुत संदिग्ध...',
      GOOD_GUESS: 'शानदार अंदाज़ा!',
      NICE_ROUND: 'बढ़िया राउंड!',
      NAMASTE: 'सभी को नमस्ते!',
      GG: 'बहुत बढ़िया खेले!',
    },
    achievements: {
      MASTER_DETECTIVE: { title: 'मास्टर जासूस', desc: 'तेज पुलिस नजर' },
      SLIPPERY_CHOR: { title: 'शातिर चोर', desc: 'पुलिस को चकमा दिया' },
      LUCKY_RAJA: { title: 'भाग्यशाली राजा', desc: '2+ बार राजा बने' },
    },
  },
};
