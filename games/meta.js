/* COSMIC ATLAS 행성 퍼즐 표. 홈·노트·소개·게임 목록이 같은 표를 쓴다.
   dir = play/<dir>/index.html. id = 노트 폴더 이름. */
window.COSMIC_PROGRESS_KEY = 'cosmic-atlas-progress-v1';
window.COSMIC_STAGES = [
  { no: 1, id: 'sand-cycle', dir: 'sand-sky', ko: '모래 하늘', en: 'Sand Sky', planet: 'WASP-107 b',
    verb: { ko: '순서대로 놓기', en: 'Place in order' },
    line: { ko: '여섯 재료를 순서대로 놓아, 제임스웹이 본 모래 하늘을 다시 만든다.', en: 'Place six ingredients in order to rebuild the sand sky Webb saw.' },
    how: { ko: '카드를 놓을 때마다 판 전체가 한 차례 자란다', en: 'Every card you place grows the whole board one step' } },
  { no: 2, id: 'green-star', dir: 'green-star', ko: '녹색 별 · 우주 연금술', en: 'Green Star · Cosmic Alchemy', planet: 'WD J1330+6435',
    verb: { ko: '합쳐서 발견하기', en: 'Combine to discover' },
    line: { ko: '아무 두 카드나 끌어 합쳐 새 카드를 발견한다. 빛에서 색이 빠져 연두가 남으면 완성.', en: 'Drag any two cards together to discover new ones. When the light loses colour and turns green, you are done.' },
    how: { ko: '조합 66개가 전부 실제 물리·화학 관계', en: 'All 66 recipes are real physics and chemistry' } },
  { no: 3, id: 'apep', dir: 'apep', ko: '껍질 장부', en: 'The Shell Ledger', planet: 'Apep',
    verb: { ko: '재고 추리하기', en: 'Measure and deduce' },
    line: { ko: '하늘을 자로 재고 장부 다섯 칸을 채운 뒤, 천 년을 돌려 관측과 겹쳐 본다.', en: 'Measure the sky with a ruler, fill five ledger entries, then run a thousand years and compare.' },
    how: { ko: '2,160가지 가설 중 관측과 맞는 것은 하나', en: 'Of 2,160 hypotheses, one matches the observation' } },
  { no: 4, id: 'iron-rain', dir: 'iron-rain', ko: '철의 저녁', en: 'Iron Evening', planet: 'WASP-76 b',
    verb: { ko: '붓고 지켜보기', en: 'Pour and watch' },
    line: { ko: '철과 구름 재료를 붓고 바람과 밤 온도를 정하면, 입자가 물리대로 응결하고 떨어진다.', en: 'Pour iron and cloud seed, set the wind and night temperature, and watch particles condense and fall.' },
    how: { ko: '같은 빛을 내는 세계가 둘이라는 논쟁까지 겪는다', en: 'You meet the real debate: two worlds give the same light' } },
  { no: 5, id: 'carbon-world', dir: 'carbon-world', ko: '레몬 세계', en: 'Lemon World', planet: 'PSR J2322−2650 b',
    verb: { ko: '합쳐서 발견하기', en: 'Combine to discover' },
    line: { ko: '두 카드를 합쳐 펄서 곁의 탄소 하늘 레몬 세계를 발견한다. 다른 세계는 실제 천체로 보여 준다.', en: 'Combine cards to discover the carbon-skied lemon world beside a pulsar. Other outcomes are real objects.' },
    how: { ko: '28장, 최단 4조합', en: '28 cards, shortest path 4 combinations' } },
  { no: 6, id: 'salt-clouds', dir: 'salt-clouds', ko: '소금 구름', en: 'Salt Clouds', planet: 'GJ 504 b',
    verb: { ko: '뿌리고 식히기', en: 'Sprinkle and cool' },
    line: { ko: '온도 단면에 재료를 뿌리면 각자의 응결 높이에 구름 뚜껑이 모인다. 제임스웹 밝기를 맞춘다.', en: 'Sprinkle materials on a temperature profile; each condenses at its own height. Match the Webb brightness.' },
    how: { ko: '염화칼륨 구름만 여덟 칸을 모두 맞춘다', en: 'Only a potassium-chloride cloud matches all eight bands' } },
  { no: 7, id: 'janus', dir: 'janus', ko: '보이지 않는 지도', en: 'The Unseen Map', planet: 'Janus',
    verb: { ko: '겨누고 읽기', en: 'Aim and read' },
    line: { ko: '잴 위상을 골라 빛을 모으고, 돌아온 숫자로 12칸 표면 지도를 확정한다.', en: 'Choose a phase, gather light, and fix a 12-cell surface map from the numbers that come back.' },
    how: { ko: '4,096개 지도 전부 유일하게 풀린다', en: 'All 4,096 maps have a unique solution' } },
  { no: 8, id: 'long-pulse', dir: 'long-pulse', ko: '다음 신호는 언제?', en: 'When Is the Next Pulse?', planet: 'GPM J1839−10',
    verb: { ko: '찍고 듣기', en: 'Predict and listen' },
    line: { ko: '기록에서 숨은 박자를 찾아 다음 펄스 셋을 찍는다. 기록 끝 너머를 맞히면 성공.', en: 'Find the hidden rhythm, mark the next three pulses, and prove it past the end of the record.' },
    how: { ko: '반주기·배주기가 실패 결말로 남는다', en: 'Half and double periods remain as failure endings' } }
];
/* 게임 페이지가 남기는 진행 기록을 읽기만 한다: { [dir]: { visited, cleared, at } } */
window.cosmicProgress = function () { try { return JSON.parse(localStorage.getItem(window.COSMIC_PROGRESS_KEY) || '{}') || {}; } catch (e) { return {}; } };
window.cosmicStageProgress = function (id) {
  const S = window.COSMIC_STAGES.find(s => s.id === id || s.dir === id); if (!S) return null;
  const p = window.cosmicProgress()[S.dir] || {};
  return { no: S.no, dir: S.dir, visited: !!p.visited, clear: !!p.cleared };
};
