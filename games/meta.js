/* COSMIC ATLAS 행성 게임 표. 홈·노트·소개·게임 목록이 같은 표를 쓴다.
   dir = play/<dir>/index.html. id = 노트 폴더 이름. open = 지금 플레이할 수 있는 행성(false 는 '준비 중').
   tease = 궁금증을 여는 한 줄 질문, fact = '오늘의 우주 한 줄'(노트 본문에 있는 사실만). */
window.COSMIC_PROGRESS_KEY = 'cosmic-atlas-progress-v1';
window.COSMIC_STAGES = [
  { no: 1, id: 'sand-cycle', dir: 'sand-sky', open: true, ko: '모래 하늘', en: 'Sand Sky', planet: 'WASP-107 b',
    verb: { ko: '순서대로 놓기', en: 'Place in order' },
    line: { ko: '여섯 재료를 순서대로 놓아, 제임스웹이 본 모래 하늘을 다시 만든다.', en: 'Place six ingredients in order to rebuild the sand sky Webb saw.' },
    how: { ko: '카드를 놓을 때마다 하늘 전체가 한 차례 자란다', en: 'Every card you place grows the whole sky one step' },
    tease: { ko: '모래가 비처럼 내리는 하늘은 어떻게 생길까?', en: 'How does a sky come to rain sand?' },
    fact: { ko: 'WASP-107 b의 구름은 규산염입니다. 지구의 모래와 암석에도 들어 있는 바로 그 물질.', en: 'The clouds of WASP-107 b are silicate: the very material in Earth\'s sand and rock.' } },
  { no: 2, id: 'green-star', dir: 'green-star', open: true, ko: '녹색 별 · 우주 연금술', en: 'Green Star · Cosmic Alchemy', planet: 'WD J1330+6435',
    verb: { ko: '합쳐서 발견하기', en: 'Combine to discover' },
    line: { ko: '아무 두 카드나 끌어 합쳐 새 카드를 발견한다. 빛에서 색이 빠져 연두가 남으면 완성.', en: 'Drag any two cards together to discover new ones. When the light loses colour and turns green, you are done.' },
    how: { ko: '조합 66가지는 모두 실제 물리·화학에서 왔다', en: 'All 66 combinations come from real physics and chemistry' },
    tease: { ko: '별은 어떻게 녹색이 될까?', en: 'How does a star turn green?' },
    fact: { ko: '약 4,000°C의 백색왜성 WD J1330+6435는 빛의 일부가 사라져 연두빛으로 계산됩니다.', en: 'WD J1330+6435, a white dwarf at about 4,000°C, is calculated to look pale green because part of its light goes missing.' } },
  { no: 3, id: 'apep', dir: 'apep', open: false, ko: '껍질 장부', en: 'The Shell Ledger', planet: 'Apep',
    verb: { ko: '재고 추리하기', en: 'Measure and deduce' },
    line: { ko: '하늘을 자로 재고 장부 다섯 칸을 채운 뒤, 천 년을 돌려 관측과 겹쳐 본다.', en: 'Measure the sky with a ruler, fill five ledger entries, then run a thousand years and compare.' },
    how: { ko: '2,160가지 답 가운데 관측과 맞는 것은 하나', en: 'Of 2,160 possible answers, only one matches the observation' },
    tease: { ko: '네 겹의 먼지 나선에는 무엇이 기록됐을까?', en: 'What is written in four spirals of dust?' },
    fact: { ko: 'Apep의 두 중심별이 서로를 한 바퀴 도는 데는 약 190년이 걸립니다.', en: 'The two central stars of Apep take about 190 years to circle each other once.' } },
  { no: 4, id: 'iron-rain', dir: 'iron-rain', open: false, ko: '철의 저녁', en: 'Iron Evening', planet: 'WASP-76 b',
    verb: { ko: '붓고 지켜보기', en: 'Pour and watch' },
    line: { ko: '철과 구름 재료를 붓고 바람과 밤 온도를 정하면, 입자가 물리대로 응결하고 떨어진다.', en: 'Pour iron and cloud seed, set the wind and night temperature, and watch particles condense and fall.' },
    how: { ko: '같은 빛을 내는 세계가 둘이라는 실제 논쟁을 만난다', en: 'You meet the real debate: two worlds give the same light' },
    tease: { ko: '이곳의 저녁에는 정말 철이 내릴까?', en: 'Does iron really fall here in the evening?' },
    fact: { ko: 'WASP-76 b의 낮은 2,400°C 이상. 철이 기체가 될 만큼 뜨겁습니다.', en: 'The day side of WASP-76 b is over 2,400°C: hot enough to turn iron into gas.' } },
  { no: 5, id: 'carbon-world', dir: 'carbon-world', open: false, ko: '레몬 세계', en: 'Lemon World', planet: 'PSR J2322−2650 b',
    verb: { ko: '합쳐서 발견하기', en: 'Combine to discover' },
    line: { ko: '두 카드를 합쳐 펄서 곁의 탄소 하늘 레몬 세계를 발견한다. 다른 세계도 모두 실제 천체다.', en: 'Combine cards to discover the carbon-skied lemon world beside a pulsar. Every other world you find is a real object too.' },
    how: { ko: '카드 28장 · 빠르면 네 번 만에 닿는다', en: '28 cards · as few as four combinations' },
    tease: { ko: '이 세계는 왜 레몬처럼 늘어났을까?', en: 'Why is this world stretched like a lemon?' },
    fact: { ko: '펄서 곁의 PSR J2322−2650 b에서는 1년이 약 7.8시간입니다.', en: 'On PSR J2322−2650 b, beside a pulsar, a year lasts about 7.8 hours.' } },
  { no: 6, id: 'salt-clouds', dir: 'salt-clouds', open: false, ko: '소금 구름', en: 'Salt Clouds', planet: 'GJ 504 b',
    verb: { ko: '뿌리고 식히기', en: 'Sprinkle and cool' },
    line: { ko: '온도 단면에 재료를 뿌리면 각자의 응결 높이에 구름 뚜껑이 모인다. 제임스웹 밝기를 맞춘다.', en: 'Sprinkle materials on a temperature profile; each condenses at its own height. Match the Webb brightness.' },
    how: { ko: '여덟 칸의 밝기를 모두 맞추는 구름은 하나뿐', en: 'Only one cloud matches all eight brightness bands' },
    tease: { ko: '분홍 행성의 흐린 하늘은 무엇으로 되어 있을까?', en: 'What is the pink planet\'s hazy sky made of?' },
    fact: { ko: 'GJ 504 b의 온도는 약 290°C. 빵 굽는 오븐 정도입니다.', en: 'GJ 504 b is about 290°C: roughly the heat of a baking oven.' } },
  { no: 7, id: 'janus', dir: 'janus', open: false, ko: '보이지 않는 지도', en: 'The Unseen Map', planet: 'Janus',
    verb: { ko: '겨누고 읽기', en: 'Aim and read' },
    line: { ko: '잴 위상을 골라 빛을 모으고, 돌아온 숫자로 12칸 표면 지도를 확정한다.', en: 'Choose a phase, gather light, and fix a 12-cell surface map from the numbers that come back.' },
    how: { ko: '4,096가지 지도, 답은 언제나 하나', en: '4,096 possible maps, always one answer' },
    tease: { ko: '한 별이 어떻게 두 얼굴을 가질까?', en: 'How can one star have two faces?' },
    fact: { ko: '야누스는 약 15분에 한 바퀴 돌며, 한쪽은 수소, 다른 쪽은 헬륨의 얼굴을 보여 줍니다.', en: 'Janus spins once in about 15 minutes, showing hydrogen on one face and helium on the other.' } },
  { no: 8, id: 'long-pulse', dir: 'long-pulse', open: false, ko: '다음 신호는 언제?', en: 'When Is the Next Pulse?', planet: 'GPM J1839−10',
    verb: { ko: '찍고 듣기', en: 'Predict and listen' },
    line: { ko: '기록에서 숨은 박자를 찾아 다음 펄스 셋을 찍는다. 기록 끝 너머를 맞히면 성공.', en: 'Find the hidden rhythm, mark the next three pulses, and prove it past the end of the record.' },
    how: { ko: '절반 박자와 두 배 박자의 함정을 피한다', en: 'Avoid the traps of half and double rhythms' },
    tease: { ko: '21분마다 켜지는 신호의 정체는?', en: 'What switches on every 21 minutes?' },
    fact: { ko: 'GPM J1839−10은 긴 침묵 사이로 약 21분마다 전파 펄스를 보냅니다.', en: 'GPM J1839−10 sends a radio pulse about every 21 minutes, between long silences.' } }
];
/* 게임 페이지가 남기는 진행 기록을 읽기만 한다: { [dir]: { visited, cleared, at } } */
window.cosmicProgress = function () { try { return JSON.parse(localStorage.getItem(window.COSMIC_PROGRESS_KEY) || '{}') || {}; } catch (e) { return {}; } };
window.cosmicStageProgress = function (id) {
  const S = window.COSMIC_STAGES.find(s => s.id === id || s.dir === id); if (!S) return null;
  const p = window.cosmicProgress()[S.dir] || {};
  return { no: S.no, dir: S.dir, visited: !!p.visited, clear: !!p.cleared };
};
