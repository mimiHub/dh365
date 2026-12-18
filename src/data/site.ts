// 사이트 콘텐츠 — (href: '/…'는 라우터 이동, '/#id'는 메인 섹션으로 이동) 마크업과 분리해 두면 백엔드 연동 시 이 파일만 API 응답으로 바꾸면 됩니다.
// 출처: 현재 dh365.co.kr (2026.10 기준). [가안] 표시는 시안용으로 새로 쓴 문구 → 클라이언트 확인 필요.

export interface NavItem {
  label: string;
  href: string;
  children?: NavItem[];
}

export const NAV: NavItem[] = [
  {
    label: '회사소개',
    href: '/about/greeting',
    children: [
      // 인사말도 /about이 아니라 /about/greeting — '/about'이면 조직도(/about/organization)에서도 인사말이 '현재 메뉴'로 잡힘
      { label: '인사말', href: '/about/greeting' },
      { label: '조직도', href: '/about/organization' },
      { label: '오시는길', href: '/about/location' },
    ],
  },
  {
    // 2026-12-04 고객 요청으로 재편: 방화셔터(스크린·철재·복합) / 단열/내풍압셔터 / 방범셔터 / 스피드도어 / 오버헤드도어 (2026-12-08 하위 메뉴 변경)
    label: '제품소개',
    href: '/products/fire',
    children: [
      { label: '방화셔터', href: '/products/fire' },
      { label: '단열/내풍압셔터', href: '/products/insulated-wind' },
      { label: '방범셔터', href: '/products/security' },
      { label: '스피드도어', href: '/products/speed-door' },
      { label: '오버헤드도어', href: '/products/overhead-door' },
    ],
  },
  {
    label: '시공사례',
    href: '/cases',
    children: [
      // 순서: 철재 → 스크린 → 내풍압 → 방범 → 제연스크린 → 망입유리 (2026-12-16 고객 요청)
      { label: '철재방화셔터', href: '/cases/steel' },
      { label: '스크린방화셔터', href: '/cases/screen' },
      { label: '단열/내풍압', href: '/cases/wind' },
      { label: '방범셔터', href: '/cases/security' },
      { label: '제연스크린', href: '/cases/smoke' },
      { label: '망입유리', href: '/cases/wired' },
    ],
  },
  {
    label: '자료실',
    href: '/library/spec',
    children: [
      { label: '시방서·일람표 및 설계도면', href: '/library/spec' },
      { label: '보도자료', href: '/library/press' },
      { label: '관련법규', href: '/library/law' },
      { label: '동영상자료', href: '/library/video' },
    ],
  },
  // 글쓰기는 목록의 '글쓰기' 버튼·퀵메뉴로 들어가므로 메뉴에는 게시판 하나만
  // 설계문의는 2026-12-16 고객 요청으로 고객센터 → 견적문의 아래로 옮김
  {
    label: '견적문의',
    href: '/quote',
    children: [
      { label: '견적문의', href: '/quote' },
      { label: '설계문의', href: '/design' },
    ],
  },
  {
    label: '고객센터',
    href: '/notice',
    children: [
      { label: '공지사항', href: '/notice' },
      { label: 'FAQ', href: '/faq' },
    ],
  },
];

export const COMPANY = {
  name: '(주)대한방화',
  nameEn: 'KOREA FIRE PROTECTION Co.,Ltd',
  ceo: '신동원',
  bizNo: '643-81-02594',
  tel: '031-388-0023',
  tel2: '031-388-0228', // 대표번호 추가 (2026-12-16 고객 요청) — 번호를 나열하는 곳에 tel과 함께 표시
  mobile: '010-2026-2288', // 견적담당 C.P (2026-12-04 변경) — 2026-12-10부터 푸터에만 표시, 나머지는 대표번호(tel)
  email: 'dh365@dh365.co.kr',
  // mapQuery: 지도 검색용 주소 — 표기용 address는 '광주시'라서 그대로 검색하면 경기도 광주시로 잡힘 → 광역시명·도로명까지만
  offices: [
    { label: '본사', address: '경기도 과천시 관문로 92, 102동 814호(중앙동, 힐스테이트과천중앙)', mapQuery: '경기도 과천시 관문로 92' },
    // 부산·광주지사는 2026-12-04 고객 요청으로 삭제 — 본사만 표기
  ],
};

export interface HeroSlide {
  eyebrow: string;
  /** 제목 위 작은 배지 (예: NEW) */
  badge?: string;
  title: string[]; // 줄 단위
  description: string;
  /** 배경: photo = 사진, spec = 인정 사이즈 도면 애니메이션, blueprint = 상세도를 청사진처럼, 없으면 셔터 그래픽 */
  visual?: { kind: 'photo' | 'blueprint'; src: string } | { kind: 'spec' };
  /** '제품 보기' 버튼 주소 (없으면 메인 제품 섹션으로) */
  link?: string;
}

// 순서: 신제품(복합) → 스크린 → 내풍압 → 시공책임 (2026-12-10 고객 요청)
export const HERO_SLIDES: HeroSlide[] = [
  {
    // 2026-12-04 신제품 안내 — 팝업 대신 메인 비주얼 첫 장 (사진을 받으면 visual을 photo로)
    eyebrow: 'NEW · COMPOSITE FIRE SHUTTER',
    badge: 'NEW',
    title: ['방화문까지 한 번에,', '복합방화셔터 출시'],
    description: '스크린셔터와 방화문이 한 세트로 닫혀 피난 동선까지 지키는 복합 방화셔터, 60분 품질인정을 받았습니다.',
    visual: { kind: 'blueprint', src: '/images/hero-composite-elevation.png' },
    link: '/products/fire/composite',
  },
  {
    eyebrow: 'LARGE SCREEN SHUTTER',
    title: ['폭 12,000mm까지,', '대형 스크린방화셔터'],
    description: '최대 12,000 × 8,500mm로 인정 사이즈를 상향, 2025년 3월 인정서를 발급받은 제품입니다.',
    visual: { kind: 'spec' },
  },
  {
    eyebrow: 'WIND RESISTANT SHUTTER',
    title: ['강풍·풍압에도 끄떡없는', '내풍압셔터'],
    description: '물류센터·공장 출입구에 최적화된 내풍압셔터로 강풍과 풍압을 견디는 안전한 개구부를 만듭니다.',
    visual: { kind: 'photo', src: '/images/hero-slide-1.png' },
  },
  {
    eyebrow: 'RESPONSIBLE CONSTRUCTION',
    title: ['한번 시공하면', '끝까지 책임집니다'],
    description: '국내 대형 건설사와 협업해 온 금속창호공사 전문회사입니다.',
    visual: { kind: 'photo', src: '/images/hero-slide-3.jpg' },
  },
];

// 회사 강점 — 3탭 구조
export const STRENGTHS = [
  {
    key: 'certified',
    title: '방화셔터 인정제품 시공',
    body: '방화셔터 인정 승인을 완료한 제품만으로 설계·시공합니다. 현장 용도에 맞는 인정 규격을 먼저 검토해 드립니다.',
    points: ['철재·스크린 방화셔터 인정제품', '현장별 인정 규격 검토'],
  },
  {
    key: 'partner',
    title: '삼성 오피스 철제방화셔터 시공',
    body: '삼성 오피스 현장에 철제방화셔터를 시공했습니다. 유리 난간·스테인리스 마감과 잘 어우러지도록, 업무·상업 시설에 맞는 깔끔한 마감으로 설치합니다.',
    points: ['대형 오피스·상업시설 시공', '마감재와 어우러지는 셔터 디테일'],
  },
  {
    // 2026-12-04 지사 삭제로 '본사·부산·광주 지사 운영'을 바꿈 — 내용 출처: 제품소개 철재방화셔터 '생산 설비' [가안]
    key: 'production',
    title: '자체 포밍 라인 직접 생산',
    body: '강판 코일을 직접 들여와 자체 포밍 라인에서 슬랫을 성형합니다. 과천 본사에서 상담부터 시공, 사후관리까지 직접 지원합니다.',
    points: ['최신 포밍기로 슬랫 직접 성형', '시공 후 유지보수 상담'],
  },
];

export const STATS = [
  // 출처: 기존 사이트 공지 '방화셔터(스크린) 대형화(12m x 8.5m) 인정서 발급 안내'
  { value: '12,000', unit: 'mm', label: '스크린방화셔터 인정 폭' },
  { value: '8,500', unit: 'mm', label: '스크린방화셔터 인정 높이' },
  { value: '8,000', unit: 'mm', label: '철재방화셔터 인정 폭' },
  // 지사 삭제(2026-12-04)로 '사업장 3곳' 대신 — 출처: 철재 비차열 60분 인정, 복합 방화셔터 60분 품질인정서 [가안]
  { value: '60', unit: '분', label: '방화셔터 인정 시간' },
];

export interface Product {
  key: string;
  name: string;
  nameEn: string;
  description: string; // [가안]
  tags: string[];
}

export const PRODUCTS: Product[] = [
  { key: 'steel', name: '철재방화셔터', nameEn: 'Steel Fire Shutter', description: '강판 슬랫으로 개구부를 차단하는 방화셔터. 인정 규격 8,000 × 4,000.', tags: ['인정제품'] },
  { key: 'screen', name: '스크린방화셔터', nameEn: 'Fire Screen Shutter', description: '내화 원단으로 가볍고 천장 공간이 좁은 곳에도 설치하는 방화셔터.', tags: ['인정제품', '대형'] },
  { key: 'smoke', name: '제연스크린', nameEn: 'Smoke Screen', description: '화재 시 연기의 확산을 막아 피난 동선을 확보하는 스크린.', tags: ['차연'] },
  { key: 'wired', name: '망입유리', nameEn: 'Wired Glass', description: '유리 속 철망이 파손 시 비산과 화염 확산을 막는 방화 유리.', tags: ['방화'] },
  { key: 'wind', name: '내풍압셔터', nameEn: 'Wind Resistant Shutter', description: '강풍과 풍압을 견디도록 보강한 셔터. 물류센터·공장 출입구용.', tags: ['산업용'] },
  { key: 'security', name: '방범셔터', nameEn: 'Security Shutter', description: '상가·창고 출입구의 침입을 막는 방범용 셔터.', tags: ['방범'] },
];

// 시공사례는 DB에서 관리 (관리자 > 시공사례, src/lib/server/cases.ts). 기존 27건은 src/lib/server/casesSeed.ts로 옮김

export const ARCHIVES = [
  { label: '시방서·일람표 및 설계도면', en: 'SPECIFICATION', href: '/library/spec' },
  { label: '보도자료', en: 'PRESS', href: '/library/press' },
  { label: '관련법규', en: 'REGULATIONS', href: '/library/law' },
  { label: '동영상자료', en: 'VIDEO', href: '/library/video' },
];

// 현재 사이트 하단 배너 링크. 배너가 이미지라 기관명 확인 필요 → 우선 도메인 표기
export const FAMILY_SITES = [
  { label: 'kd2.co.kr', href: 'http://www.kd2.co.kr/' },
  { label: 'shutter.or.kr', href: 'http://shutter.or.kr/' },
  { label: '대한전문건설협회', href: 'https://www.kosca.or.kr/' },
];
