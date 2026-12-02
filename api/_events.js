// COSMIC ATLAS 함께 보는 밤 — 행사 목록(서버·화면 공용 사실). '_' 로 시작해 함수로 배포되지 않는다.
// 시각은 모두 한국 시간(+09:00). 근거는 site4/event/research.md.
const EVENTS = [
  { id: 'geminids-2026',
    from: '2026-12-12T18:00:00+09:00',     // 함께 보기 문 열림
    to:   '2026-12-16T06:00:00+09:00',
    mainFrom: '2026-12-14T21:00:00+09:00', // 메인 밤 14→15 (극대 14일 23시 무렵: KASI 2026 천문력·IMO)
    mainTo:   '2026-12-15T06:00:00+09:00',
    secondFrom: '2026-12-13T21:00:00+09:00', // 둘째 밤 13→14
    secondTo:   '2026-12-14T06:00:00+09:00',
    peakAt:   '2026-12-14T23:00:00+09:00' }
];
const ms = s => Date.parse(s);
function eventAt(ts) {
  const t = ts == null ? Date.now() : Number(ts);
  for (const e of EVENTS) if (t >= ms(e.from) && t < ms(e.to)) return e.id;
  return '';
}
function byId(id) { return EVENTS.find(e => e.id === id) || null; }
module.exports = { EVENTS, eventAt, byId };
