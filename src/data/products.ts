// 제품 상세페이지 콘텐츠 — 마크업과 분리 (site.ts와 같은 원칙: 백엔드 연동 시 이 파일만 API로 교체)
// 출처: 「카탈로그_대한방화.pdf」(공사지명원 ver.2026), 메뉴 구성은 「제품소개에 들어가는 내용.pdf」
//
// 표기 규칙
// - specs / maxSize / certs : 카탈로그 수치를 그대로 옮김 (임의 수정 금지)
// - summary / intro / features 문구 : 카탈로그 내용을 사이트용으로 새로 쓴 것 → [가안], 클라이언트 확인 필요
//   (카탈로그 문구 일부가 타사 브로슈어 문장 그대로라 원문 사용을 피함)
// - todo : 카탈로그에 내용이 없거나 서로 맞지 않는 부분 (화면에는 표시하지 않음 — 클라이언트 확인 요청서로 정리)

export type ProductCategory = 'fire' | 'insulated-wind' | 'security' | 'speed-door' | 'overhead-door';

export interface SpecRow {
  label: string;
  value: string;
}

export interface Feature {
  title: string;
  body: string;
}

/** 공인시험기관 시험성적서 — 원본 내용을 그대로 옮김(수치 수정 금지) */
export interface TestReport {
  title: string;
  lab: string; // 시험기관
  accreditation?: string; // 인정기구
  reportNo: string;
  client: string; // 의뢰자 — 대한방화 명의가 아닐 수 있으므로 반드시 표기
  subject: string; // 시험대상
  method: string; // 시험방법(규격)
  testDate: string;
  issueDate: string;
  specimen: string; // 시험체 규격
  results: { item: string; criterion: string; time: string; result: string }[];
  /** 차열성: 60분 시점 평균·최대 온도와 기준 */
  heat?: { avg: number; avgLimit: number; max: number; maxLimit: number };
  note: string; // 성적서 원문 단서 조항
  /** 제목 옆 배지 (기본: '60분 전 항목 적합' — 방화 성적서용) */
  badge?: string;
  /** 결과표 열 제목 바꾸기 (기본: 시험항목 / 기준 / 시간 / 결과) */
  columns?: [string, string, string, string];
  /** 원본 스캔 이미지가 몇 쪽인지 (기본: '3쪽') */
  scanPage?: string;
  /** 'cert'면 품질인정서 — 정보 라벨을 인정기관·인정번호·인정업체… 로 바꿔 표시 */
  kind?: 'report' | 'cert';
}

export interface ProductDetail {
  slug: string; // URL 조각 (/products/:slug)
  category: ProductCategory;
  name: string;
  nameEn: string;
  model?: string; // 카탈로그 모델명
  summary: string; // 카드·목록용 한 줄 [가안]
  intro: string; // 상세 상단 소개 [가안]
  maxSize?: { width: number; height: number }; // mm
  features: Feature[];
  uses: string[];
  specs: SpecRow[];
  certs?: string[]; // 시험성적서·특허 등
  reports?: TestReport[];
  sharedSafety?: boolean; // true면 FIRE_SAFETY 공통 블록을 함께 노출
  /** 구성품 카드 (이미지는 ProductPage의 COMPONENT_IMAGES에서 같은 순서로) */
  /** group: 같은 group끼리 소제목 아래 묶음(알루미늄 내풍압 '셔터의 구성'), body의 줄바꿈(\n)은 그대로 표시 */
  components?: { name: string; nameEn: string; body: string; group?: string }[];
  /** 구성품 블록 제목 바꾸기 (기본: COMPONENTS / 구성품) */
  componentsHead?: { en: string; title: string };
  /** 자동 복구 등 단계별 동작 설명 (이미지는 ProductPage의 STEP_IMAGES) */
  steps?: { title: string; heading: string; items: { title: string; body: string }[] };
  /** 선택 가능한 색상 — hex는 화면 표시용 근사색 */
  colors?: { name: string; nameEn: string; hex: string; vision?: boolean }[];
  /** 색상 블록 제목·안내문 바꾸기 (기본: DOOR COLOR / 도어 색상 / 시트 색상 안내 — 스피드도어용) */
  colorsHead?: { en: string; title: string; lead: string };
  /** true면 색상을 별도 블록 대신 사양 섹션의 도면(사진) 아래에 견본으로 표시 — 제목은 colorsHead.title, 안내는 colorsHead.lead */
  colorsInSpec?: boolean;
  /** 비교 — [우리 제품 사진 카드 | 비교 대상 사진 카드] + 항목별 비교표 (사진은 ProductPage의 COMPARE_IMAGES, ours·others 순서) */
  comparison?: {
    title: string;
    lead?: string;
    ours: { label: string; caption: string };
    others: { label: string; caption: string };
    rows: { item: string; ours: string; others: string }[];
  };
  /** 투시창(채광창) 안내 — 그림은 ProductPage의 WINDOW_IMAGES */
  window?: { title: string; spec: string; body: string };
  /** 부착 가능한 센서·조작 장치 */
  sensors?: { name: string; nameEn: string; body: string }[];
  /** 패널(슬랫) 종류 — 규격·피치 비교 카드 (이미지는 ProductPage의 PANEL_IMAGES) */
  panels?: { name: string; nameEn: string; thickness: string; pitch: string }[];
  /** 패널 블록 제목·라벨 바꾸기 (기본: PANEL / 패널 종류 / 전체 두께) — 알루미늄은 '슬랫 종류' */
  panelsHead?: { en: string; title: string; sizeLabel: string };
  /** 형태(일반형·비상문 일체형 등) — 사진은 ProductPage의 TYPE_IMAGES (형태마다 여러 장이면 → 화살표로 이어 붙임) */
  types?: { name: string; nameEn: string; body: string }[];
  /** 용도별 사양·작동 (방화용/방범용 등) — icon: fire | security */
  usages?: { name: string; nameEn: string; icon: 'fire' | 'security'; spec: string; specLabel: string; items: string[] }[];
  /** 생산 설비 소개 — 사진은 ProductPage의 PRODUCTION_IMAGES */
  /** steps: 사진마다 붙는 공정 이름·설명 (PRODUCTION_IMAGES와 같은 순서) */
  production?: { title: string; body: string; steps?: { title: string; body: string }[] };
  /** 슬랫 계열별 두께 비교표 — 계열마다 [사진 + 두께별 전체두께·피치 표] (사진은 ProductPage의 SLAT_GROUP_IMAGES, 같은 순서) */
  slatGroups?: { name: string; nameEn: string; body: string; rows: { thickness: string; total: string; pitch: string }[] }[];
  /** 슬랫별 시험성적 — 내풍압(m/s)·열관류율·기밀성. 출처: 대한방화 단가표의 시험성적서 스펙 (2026-12-08). 값이 없는 칸은 '—' */
  performance?: { slat: string; wind?: string; uValue?: string; airtight?: string }[];
  /** 개폐 방식 — 헤드룸(천장 여유 공간)에 따라 고르는 타입 (그림은 OPEN_TYPE_IMAGES, 같은 순서) */
  openTypes?: { name: string; nameEn: string; headroom: string; body: string }[];
  /** 작동 순서 — 도면 자리에 [셔터+방화문 그림 + 단계 선택]으로 표시 (복합셔터). 그림 상태는 단계 순서로 정해짐: 평상시·감지·닫힘·대피 */
  operation?: { title: string; items: { title: string; body: string }[] };
  /** 설계 시 유의사항 — 번호 카드 블록 */
  designNotes?: { title: string; body: string }[];
  /** 성적서 섹션 제목 바꾸기 (기본: TEST REPORT / 공인 시험성적서) */
  reportsHead?: { en: string; title: string };
  todo?: string[];
}

/** 카테고리 안의 2단계 구분 (방화셔터·단열내풍압셔터·방범셔터) */
export interface ProductGroup {
  key: string;
  label: string;
  /** 이 구분을 고르면 카테고리 강조 문장 대신 노출 [가안] */
  highlight?: string;
  slugs: string[];
}

export interface CategoryInfo {
  key: ProductCategory;
  label: string;
  labelEn: string;
  /** 카테고리 카드의 한 줄 설명 [가안] */
  summary: string;
  /** 카드 아래 강조 문장 [가안]. *별표* 로 감싼 부분이 블루 강조 */
  highlight: string;
  /** groups가 있으면 카드는 선택한 구분의 제품만 보여줌 */
  groups?: ProductGroup[];
  slugs: string[];
}

/** 구분 목록에서 slugs를 모아 카테고리 전체 slugs를 만듦 — 같은 목록을 두 번 적지 않게 */
const withGroups = (c: Omit<CategoryInfo, 'slugs'> & { groups: ProductGroup[] }): CategoryInfo => ({
  ...c,
  slugs: c.groups.flatMap((g) => g.slugs),
});

/**
 * 제품소개 카테고리 = 상단 탭(1단계). 2026-12-04 고객 요청으로 재편
 * ⑴ 방화셔터(스크린·철재·복합) ⑵ 단열내풍압셔터(단열내풍압·내풍압·단열) ⑶ 방범셔터(알루미늄·스텐) ⑷ 스피드도어 ⑸ 오버헤드도어
 * 예전 주소(/products/screen·steel·aluminum·new)는 LEGACY_CATEGORY로 새 카테고리에 연결
 */
export const PRODUCT_CATEGORIES: CategoryInfo[] = [
  withGroups({
    key: 'fire',
    label: '방화셔터',
    labelEn: 'Fire Shutter',
    summary: '스크린·철재·복합, 인정받은 방화셔터',
    highlight: '스크린·철재·복합 방화셔터 모두 *인정제품*으로 설계·시공하고, *3가지 특허 출원 안전장치*를 기본 적용합니다.',
    groups: [
      {
        key: 'screen',
        label: '스크린방화셔터',
        highlight: '천장 속에 *감춰 설치*하는 가벼운 내화 스크린에, *3가지 특허 출원 안전장치*를 더했습니다.',
        slugs: ['screen'],
      },
      {
        key: 'steel',
        label: '철재방화셔터',
        highlight: '*밀폐성과 내구성*이 뛰어난 비차열 60분 인정 철재셔터에, *3가지 특허 출원 안전장치*를 기본 적용합니다.',
        slugs: ['steel', 'steel-insulated'],
      },
      {
        key: 'composite',
        label: '복합셔터',
        highlight: '스크린셔터와 방화문이 한 세트로 닫히는 *복합 방화셔터*, *60분 품질인정*을 받은 신제품입니다.',
        slugs: ['composite'],
      },
    ],
  }),
  withGroups({
    key: 'insulated-wind',
    label: '단열/내풍압셔터',
    labelEn: 'Insulated Wind Shutter',
    summary: '강풍을 견디고 열을 지키는 단열·내풍압 셔터',
    highlight: '*강풍을 견디는 내풍압*과 *우레탄 단열*을 현장에 맞게 골라 적용합니다.',
    // 2026-12-08 고객 요청으로 하위 메뉴 4개: 단열 / 스틸단열 / 내풍압 / 단열내풍압
    groups: [
      {
        key: 'insulated',
        label: '단열셔터',
        highlight: '우레탄을 충진한 슬랫으로 *열관류율 1.233W/㎡K*, *기밀성 1등급*을 확인받은 단열셔터입니다.',
        slugs: ['al-insulated'],
      },
      {
        key: 'steel-insulated',
        label: '스틸단열셔터',
        highlight: '알루미늄보다 *부식에 강하고 경제적인 이중스틸* 슬랫에 *단열·50m/s 내풍압*을 함께 담았습니다.',
        slugs: ['steel-wind-insulated'],
      },
      {
        key: 'wind',
        label: '내풍압셔터',
        highlight: '바람이 강한 *남부지방*과 해안가에서 *45m/s 강풍*을 견디는 내풍압셔터입니다.',
        slugs: ['al-wind'],
      },
      {
        key: 'insulated-wind',
        label: '단열내풍압셔터',
        highlight: '우레탄 충진 슬랫에 윈드락을 더해 *단열*과 *50m/s 내풍압*을 함께 갖춘 알루미늄 셔터입니다.',
        slugs: ['al-wind-insulated'],
      },
    ],
  }),
  withGroups({
    key: 'security',
    label: '방범셔터',
    labelEn: 'Security Shutter',
    summary: '파이프·웨이브·스텐·알루미늄, 매장과 출입구를 지키는 방범셔터',
    highlight: '*스테인리스*와 *알루미늄* 방범셔터로 침입은 막고, 매장 안은 보여줍니다.',
    // 2026-12-08 고객 요청으로 하위 메뉴 5개: 싱글파이프 / 이중파이프 / 웨이브방범 / 스텐방범(판형) / 알루미늄
    groups: [
      {
        key: 'pipe-single',
        label: '싱글파이프',
        highlight: '부식에 강한 *스테인리스 파이프*로, 닫혀 있어도 *안이 보이는* 방범셔터입니다.',
        slugs: ['pipe-single'],
      },
      {
        key: 'pipe-double',
        label: '이중파이프',
        highlight: '수직으로 올라가 겹쳐지는 *이중 스텐파이프*로, *작은 박스 공간*에도 설치합니다.',
        slugs: ['pipe-double'],
      },
      {
        key: 'wave',
        label: '웨이브방범',
        highlight: '물결형 그물망으로 *침입은 막고*, 매장 안은 *보여주는* 방범셔터입니다.',
        slugs: ['wave'],
      },
      {
        key: 'stainless-plate',
        label: '스텐방범(판형)',
        highlight: '*스테인리스 판* 슬랫으로 방범과 방화를 *셔터 하나*로 해결합니다.',
        slugs: ['steel-security'],
      },
      {
        key: 'aluminum',
        label: '알루미늄',
        highlight: '가볍고 녹이 잘 슬지 않는 *알루미늄 슬랫* 방범셔터입니다.',
        slugs: ['al-security'],
      },
    ],
  }),
  {
    key: 'speed-door',
    label: '스피드도어',
    labelEn: 'Speed Door',
    summary: '부딪혀도 자동으로 복구되는 고속 개폐 도어',
    highlight: '차량이 잦은 출입구에서 *빠르게 여닫고*, 부딪혀도 *스스로 복구*되는 고속 도어입니다.',
    slugs: ['speed-door'],
  },
  {
    key: 'overhead-door',
    label: '오버헤드도어',
    labelEn: 'Overhead Door',
    summary: '단열·방음·내풍압을 갖춘 패널형 산업용 도어',
    highlight: '*단열·방음·내풍압*을 패널 하나로 해결하는 물류창고·격납고용 도어입니다.',
    slugs: ['overhead-door'],
  },
];

/** 2026-12-04 재편 전 카테고리 주소 → 새 카테고리 (메뉴·북마크로 들어온 예전 주소가 끊기지 않게) */
export const LEGACY_CATEGORY: Record<string, { category: ProductCategory; slug: string }> = {
  screen: { category: 'fire', slug: 'screen' },
  steel: { category: 'fire', slug: 'steel' },
  new: { category: 'fire', slug: 'composite' },
  aluminum: { category: 'security', slug: 'al-security' },
};

/** 제품별 시공사례 분류 (/cases/:key) — 제품소개에서 '시공사례 보기'로 연결. 사례가 없는 제품은 넣지 않음 */
export const CASE_CATEGORY_OF: Partial<Record<string, string>> = {
  screen: 'screen',
  steel: 'steel',
  'steel-insulated': 'steel',
  'al-wind': 'wind',
  'al-wind-insulated': 'wind',
  'pipe-single': 'security',
  'pipe-double': 'security',
  'steel-security': 'security',
  wave: 'security',
  'al-security': 'security',
};

/**
 * 방화셔터 공통 안전장치 — 스크린·철재 상세에 같이 노출 (sharedSafety: true)
 * 출처: 인사말(특허 3종), 3) 대한방화 설치 방화셔터 특징 p.6~7
 */
export const FIRE_SAFETY = {
  // 카탈로그 p.3: 본문은 '3가지 특허 받은', 바로 아래 ☞는 '특허 출원 항목' → 확인 전까지 '출원'으로 표기
  headline: '3가지 특허 출원 안전장치를 기본 적용합니다', // [가안]
  patents: [
    { title: '음성안내', body: '상승·하강, 오동작, 장애물 감지 시 상황을 음성으로 안내합니다.' },
    { title: '낙하 방지 장치', body: '하강 중 브라켓 체인이 끊어져도 셔터가 추락하지 않도록 막습니다.' },
    { title: '비상 올림 버튼', body: '셔터가 내려온 상태에서도 비상 탈출을 위해 셔터를 올릴 수 있습니다.' },
  ],
  obstacle: {
    title: '장애물 감지장치',
    badge: '특허 출원',
    body: '셔터 하부에 장애물이 닿으면 자동으로 5초간 올라가 멈추고 음성으로 알립니다. 장애물을 치우지 않으면 다시 올라가 멈춥니다.',
  },
  bracket: {
    title: '안전 브라켓트',
    body: '체인 이탈·연결부 풀림 시 셔터 추락을 막습니다. 500K 이상 모터에 기본 장착(옵션 아님)되며, 체인 처짐을 막는 방진 러버를 기본 적용했습니다.',
  },
  voiceMessages: [
    '1차 전원이 차단되었으니 1차 전원을 확인하세요',
    '화재발생 화재발생 신속히 대피하시기 바랍니다.',
    '화재로 셔터가 막혔습니다. 비상구로 탈출하시기 바랍니다.',
    '셔터가 내려오고 있습니다. 주의하세요.',
    '버튼 조작음 : 정지 ~ 상승 ~ 하강 ~',
    '셔터가 장애물에 걸렸습니다. 장애물을 옮겨주세요.',
  ],
  details: [
    { title: '방화·방범 연동', body: '방화셔터가 하강하면 방범셔터가 상승하도록 동작을 연동합니다.' },
    { title: '수동 체인', body: '정전 시에도 수동 체인으로 개폐할 수 있습니다.' },
    { title: '결선 단자 안전 덮개', body: '컨트롤러 결선 단자에 덮개를 씌워 감전·단락을 예방합니다.' },
    { title: '난연 소재 전선·컨트롤박스', body: '전선과 컨트롤박스에 난연 소재를 사용합니다.' },
    { title: '알루미늄 바디 접지', body: '방열이 좋은 알루미늄 모터 바디에 접지 연결선을 둡니다.' },
    { title: '모터 안전 포장', body: '에어캡과 골판지로 이중 포장해 운송 중 파손을 막습니다.' },
  ],
  // 2) DH 모터 시스템 개요
  motor: {
    capacities: ['300K', '400K', '500K', '600K', '800K', '1000K', '1500K'],
    wiring: [
      { label: '폐쇄기선', value: '1.5 SQ 2선' },
      { label: '전원선', value: '2.5 SQ 2선' },
    ],
    controllers: [
      { label: '방범 스위치', value: '70 × 120 × 22' },
      { label: '연동제어기 노출형', value: '215 × 285 × 85' },
      { label: '연동제어기 매립형', value: '276 × 350 × 10' },
      { label: '뒷박스', value: '230 × 310 × 75' },
    ],
  },
  patent: { no: '제 10-2121150 호', title: '방화스크린셔터 구동장치', registered: '2020.06.03' },
};

/** 내풍압 계열(내풍압셔터·내풍압단열셔터) 공통 '셔터의 구성' — 가이드레일·윈드락·하단바가 같음 */
const WIND_SHUTTER_PARTS: ProductDetail['components'] = [
    { group: '가이드레일 + 윈드락 + 슬랫', name: 'DJWL-1 조합', nameEn: 'AL GUIDE RAIL 5T', body: 'AL 슬랫 1.2T / 1.3T × 15mm\n피치 72mm · 윈드락 DJWL-1' },
    { group: '가이드레일 + 윈드락 + 슬랫', name: 'DJWL-2 조합', nameEn: 'AL GUIDE RAIL 5T', body: 'AL 슬랫 1.3T × 22.4mm\n피치 72mm · 윈드락 DJWL-2' },
    { group: '가이드레일 + 윈드락 + 슬랫', name: 'DJWL-3 조합', nameEn: 'AL GUIDE RAIL 5T', body: 'AL 슬랫 1.2T / 1.3T × 15mm\n피치 72mm · 윈드락 DJWL-3' },
    { group: '가이드레일 + 윈드락 + 슬랫', name: 'DJWL-4 조합', nameEn: 'AL GUIDE RAIL 5T', body: 'AL 슬랫 1.3T × 22.4mm\n피치 72mm · 윈드락 DJWL-4' },
    { group: '윈드락', name: 'DJWL-1', nameEn: 'WIND LOCK', body: '재질 AL' },
    { group: '윈드락', name: 'DJWL-2', nameEn: 'WIND LOCK · 22.4mm', body: '재질 아세탈' },
    { group: '윈드락', name: 'DJWL-3', nameEn: 'WIND LOCK', body: '재질 AL' },
    { group: '윈드락', name: 'DJWL-4', nameEn: 'WIND LOCK', body: '재질 아세탈' },
    { group: '가이드레일 · 하단바', name: '가이드레일', nameEn: 'GUIDE RAIL', body: '양쪽에 각파이프를 지지해 강한 풍압에 견디도록 설계했습니다.' },
    { group: '가이드레일 · 하단바', name: '가이드레일', nameEn: 'GUIDE RAIL', body: 'AL 내풍압 가이드레일' },
    { group: '가이드레일 · 하단바', name: '하단바 T 타입', nameEn: 'BOTTOM BAR · TYPE T', body: 'TYPE T' },
    { group: '가이드레일 · 하단바', name: '하단바 I 타입', nameEn: 'BOTTOM BAR · TYPE I', body: 'TYPE I' },
];

/** 철재방화셔터·철재단열방화셔터 공통 — 구조가 같고 슬랫 속 충전재만 다름 */
const STEEL_TYPES: ProductDetail['types'] = [
  { name: '일반형', nameEn: 'STANDARD', body: '개구부 전체를 슬랫으로 막는 일반적인 철재방화셔터입니다.' },
  // 비상문 일체형은 인정제품이 없어 제거 (2026-12-04 고객 요청)
];
const STEEL_PRODUCTION: ProductDetail['production'] = {
  title: '최신 포밍기 보유로 슬랫 품질이 우수합니다',
  body: '강판 코일을 직접 들여와 자체 포밍 라인에서 슬랫을 성형합니다.',
  // 공정 이름·설명은 사진을 보고 붙인 것 → 확인 필요
  steps: [
    { title: '강판 코일 입고', body: '규격에 맞는 전기아연도금 강판 코일을 들여옵니다.' },
    { title: '언코일링', body: '코일을 풀어 포밍기에 일정한 속도로 공급합니다.' },
    { title: '롤 포밍', body: '여러 단의 롤러를 거치며 슬랫 단면을 성형합니다.' },
    { title: '절단 · 검수', body: '정해진 길이로 절단하고 치수와 표면을 검수합니다.' },
  ],
};

export const PRODUCT_DETAILS: ProductDetail[] = [
  // ─────────────────────────── ⑴ 스크린방화셔터 · ⑵ 철재방화셔터 ───────────────────────────
  {
    slug: 'screen',
    category: 'fire',
    name: '스크린방화셔터',
    nameEn: 'Fire Screen Shutter',
    summary: '천장 속에 감춰 설치하는 가볍고 조용한 방화셔터',
    intro:
      '내화 코팅한 유리섬유 직물(와이어·실리카)을 본체로 한 방화셔터입니다. 천장 안에 완전히 숨겨 설치할 수 있어 아트리움, 계단, 로비, 엘리베이터 앞처럼 공간의 미관이 중요한 곳에 적합합니다.',
    maxSize: { width: 12500, height: 8500 }, // 단가표(2026-12-08 받음) 「대형 방화스크린 12,500 × 8,500 수직 비차열 120분」
    features: [
      { title: '낮은 낙하 사고 위험', body: '철재셔터보다 가벼워 낙하 사고 위험이 적습니다.' },
      { title: '경제적인 비용', body: '철재방화셔터보다 설치 비용이 저렴합니다.' },
      { title: '조용하고 부드러운 작동', body: '하강 시 소음이 적고 부드럽게 움직여 심리적 안정감을 줍니다.' },
      { title: '인테리어와 조화', body: '천장 속에 감춰져 인테리어가 중요한 공간에도 잘 어울립니다.' },
      { title: '직접 생산', body: '김포 공장 컨베이어 라인에서 하루 70틀까지 제작하며, 실리카 98% 정품 원단만 사용합니다(성적서 사양).' },
    ],
    uses: ['아트리움·개방형 공간', '계단', '로비', '상업시설 엘리베이터 앞', '물류센터 하역장'],
    specs: [
      { label: '케이스', value: 'EGI 1.55mm' },
      { label: '마환봉', value: '6mm' },
      { label: '감기샤프트', value: '60.5 × 2.9mm + 114.3 × 2mm' },
      { label: '전동개폐기', value: 'DH-150K' },
      { label: '베어링부', value: 'DH-380B' },
      { label: '앵글', value: '40 × 40 × 3mm' },
      { label: '스크린', value: '와이어 글라스 코팅직물 0.7mm' },
      { label: '가이드레일', value: 'EGI 1.55mm + 마감재 SUS 1.2mm' },
      { label: '하단마감재', value: 'SUS 1.55mm' },
      { label: '인정 크기', value: '8,000 × 4,000mm 이내 · 수직 비차열 60분' },
      { label: '인정 크기 (대형)', value: '12,500 × 8,500mm 이내 · 수직 비차열 120분' },
    ],
    certs: ['방화스크린셔터 구동장치 특허 제10-2121150호'],
    sharedSafety: true,
    todo: [
      '구조도: 가이드레일 마감재가 "SUS 1.2m"로 표기됨 → "1.2mm" 오기로 보임(사양표는 1.2mm). 도면 수정 필요',
      '안전장치 3종(음성안내·낙하 방지·비상 올림): 카탈로그 p.3에 "특허 받은"과 "특허 출원"이 함께 적혀 있음 → 현재 "특허 출원"으로 표기. 등록 특허라면 특허번호 받아서 표기 변경',
      '최대 사이즈: 단가표(2026-12-08) 12,500 × 8,500 비차열 120분으로 반영. 카탈로그 11,700 × 8,500, 기존 공지·메인 배너·인사말 12,000 × 8,500(2025년 3월 인정서)과 다름 → 최신 인정서 확인',
      '원단 두께: 도면 0.7mm(와이어) / 설치제품 소개 0.8mm(실리카) — 와이어·실리카 두 종을 나눠 표기할지 확인',
      '카탈로그 원문에 "국민방화 스크린셔터"라는 타사명이 들어 있음 → 사이트에는 쓰지 않음',
    ],
  },
  {
    slug: 'steel',
    category: 'fire',
    name: '철재방화셔터',
    nameEn: 'Steel Fire Shutter',
    summary: '밀폐성과 내구성이 뛰어난 강판 슬랫 방화셔터',
    intro:
      '전기아연도금 강판을 슬래팅·포밍한 슬랫으로 만든, 가장 널리 쓰이는 방화셔터입니다. 화재 시 불길을 차단해 대피 시간을 벌고 확산을 막아 인명과 재산을 보호하고 화재 진압을 돕습니다. 방화용·방범용으로 용도에 맞게 쓸 수 있습니다.',
    maxSize: { width: 8000, height: 4000 },
    features: [
      { title: '밀폐성능과 내구성', body: '견고한 강판 슬랫으로 방화 구획을 확실하게 나눕니다.' },
      { title: '공간 활용', body: '건축물 내부 면적을 최대한 살릴 수 있습니다.' },
      { title: '좁은 곳에도 설치', body: '좁은 통로, 비상계단, 백화점 에스컬레이터 주변에도 효과적으로 설치합니다.' },
      { title: '비차열 60분 인정제품', body: '경동기업 비차열 60분 방화셔터 자재를 사용합니다.' },
    ],
    uses: ['공장', '물류창고·창고', '발전소', '주차램프·차고·주차장', '상업시설', '비상계단·좁은 통로', '백화점 에스컬레이터 주변'],
    specs: [
      { label: '케이스', value: 'EGI 1.55mm' },
      { label: '조인트바', value: 'EGI 1.55mm' },
      { label: '전동개폐기', value: 'KD-모터' },
      { label: '베어링부', value: 'KD-브라켓트' },
      { label: '앵글', value: '50 × 50 × 4mm' },
      { label: '가이드레일', value: 'EGI 1.55mm + 마감재 SUS 1.2 / EGI 1.15mm' },
      { label: '슬랫', value: 'EGI 1.6T (방화용) · EGI 1.2T (방범용)' },
      { label: '하단마감재', value: 'SUS / EGI 1.55mm' },
      { label: '인정 크기', value: '8,000 × 4,000mm 이내 · 수직 비차열 60분' },
    ],
    // 형태·용도·생산: 철재방화셔터 소개 자료(「소방법 기준에 적합한 정품 자재만을 고집합니다」 페이지)
    types: STEEL_TYPES,
    usages: [
      { name: '방화용', nameEn: 'FIRE', icon: 'fire', specLabel: '슬랫', spec: 'EGI 1.6T', items: ['1차 연기감지 + 2차 열감지 2단 강하', '연동제어기 사용'] },
      { name: '방범용', nameEn: 'SECURITY', icon: 'security', specLabel: '슬랫', spec: 'EGI 1.2T', items: ['UP / DOWN 스위치 장착'] },
    ],
    production: STEEL_PRODUCTION,
    // 비상문 일체형 차연·내화 시험성적서(2020TSE0051-1-1)는 비상문 일체형 제거와 함께 내림 (2026-12-04)
    certs: ['국토교통부 고시 제2016-193호 「자동방화셔터 및 방화문의 기준」'],
    sharedSafety: true,
    todo: [
      '형태·용도·포밍 사진: 받은 소개 자료 캡처에서 잘라 쓴 저해상도 사진 → 원본 요청, 자료 출처(타사 사이트 여부) 확인',
      '국토교통부 고시 제2016-193호는 이후 개정됨 → 현행 고시 번호로 표기할지 확인',
      '중량물이라 일정 크기를 넘으면 설치가 어려울 수 있음(자료 원문) → 최대 크기 8,000 × 4,000과 함께 안내 문구 넣을지 확인',
      '안전장치 3종(음성안내·낙하 방지·비상 올림): 카탈로그 p.3에 "특허 받은"과 "특허 출원"이 함께 적혀 있음 → 현재 "특허 출원"으로 표기. 등록 특허라면 특허번호 받아서 표기 변경',
      '시험성적서: 의뢰자가 (주)동도산업이고 "용도 이외 사용 금지 / 설계사무소 참고용"으로 발급됨 → 대한방화 사이트 게시 가능 여부·동도산업과의 관계(제조사 등) 클라이언트 확인',
      '도면 하단 치수: 다시 그린 도면은 30 / 2,740 / 30(합 2,800) — 성적서·카탈로그 원본은 130 / 2,740 / 130(합 3,000). 도면 수정 필요',
      '강판 두께: 소개 자료 1.6T(방화용)·1.2T(방범용) / 도면 슬랫 EGI 1.55mm — 도면 표기 통일 필요',
      '인사말의 "폭 8,000·높이 4,000 초과 대형사이즈 가능"과 최대 8,000 × 4,000 표기가 충돌 — 확인',
    ],
  },
  {
    // 철재방화셔터와 구조·부품이 같고 슬랫 내부 충전재만 다름(미미 님 확인) → 겹치는 내용은 철재방화셔터와 같은 값을 씀
    slug: 'steel-insulated',
    category: 'fire',
    name: '철재단열방화셔터',
    nameEn: 'Insulated Steel Fire Shutter',
    summary: '철재방화셔터 슬랫 속에 단열재를 충진한 방화셔터',
    intro:
      '철재방화셔터와 같은 전기아연도금 강판 슬랫 구조에, 슬랫 내부에 단열재를 충진해 단열 성능을 더한 방화셔터입니다. 화재 시 불길을 차단해 대피 시간을 벌고 확산을 막으며, 냉난방이 필요한 공장·물류창고 출입구에 적합합니다.',
    maxSize: { width: 8000, height: 4000 },
    features: [
      { title: '단열재 충진', body: '강판 슬랫 내부에 단열재를 채워 실내외 열 전달을 줄입니다.' },
      { title: '밀폐성능과 내구성', body: '견고한 강판 슬랫으로 방화 구획을 확실하게 나눕니다.' },
      { title: '공간 활용', body: '건축물 내부 면적을 최대한 살릴 수 있습니다.' },
      { title: '좁은 곳에도 설치', body: '좁은 통로, 비상계단, 백화점 에스컬레이터 주변에도 효과적으로 설치합니다.' },
    ],
    uses: ['공장', '물류창고', '냉난방 구역 출입구', '차고·주차장', '비상계단·좁은 통로'],
    specs: [
      { label: '케이스', value: 'EGI 1.55mm' },
      { label: '조인트바', value: 'EGI 1.55mm' },
      { label: '전동개폐기', value: 'KD-모터' },
      { label: '베어링부', value: 'KD-브라켓트' },
      { label: '앵글', value: '50 × 50 × 4mm' },
      { label: '가이드레일', value: 'EGI 1.55mm + 마감재 SUS 1.2 / EGI 1.15mm' },
      { label: '슬랫', value: 'EGI 1.55mm (내부 단열재 충진)' },
      { label: '하단마감재', value: 'SUS / EGI 1.55mm' },
    ],
    types: STEEL_TYPES,
    production: STEEL_PRODUCTION,
    sharedSafety: true,
    todo: [
      '철재방화셔터와 충전재만 다르다는 전제로 사양·도면·최대 크기·특징·안전장치를 같은 값으로 채움 → 충전재 종류(우레탄·글라스울 등)와 두께 확인',
      '인정 등급(비차열/차열 시간) 확인 — 철재방화셔터의 "비차열 60분 인정제품"은 그대로 옮기지 않음',
      '시험성적서(KICT 2020TSE0051-1-1)는 특정 시험체 성적서라 이 페이지에 옮기지 않음 — 단열 제품 성적서가 있으면 요청',
      '갤러리 사진은 철재방화셔터 사진을 임시로 같이 씀 → 철재단열방화셔터 사진 요청',
    ],
  },

  // ─────────────────────────── ⑶ 알루미늄셔터 ② 단열 ③ 내풍압 ④ 내풍압단열 ───────────────────────────
  {
    slug: 'al-insulated',
    category: 'insulated-wind',
    name: '단열셔터',
    nameEn: 'AL. Insulated Shutter',
    summary: '우레탄을 충진한 알루미늄 슬랫 단열셔터',
    intro:
      'AL6063 이중압출 슬랫 속에 우레탄을 충진한 단열셔터입니다. KS F 2278(창호의 단열성 시험)에 따른 열관류율 기준을 충족해 에너지 절약형 건물에 적합합니다.',
    features: [
      { title: '열관류율 1.233W/㎡K', body: '열관류율 1.233W/㎡K, 기밀성 1등급 시험성적서를 보유하고 있습니다.' },
      { title: '가볍고 조용한 개폐', body: '내구성이 좋고 특수수지를 사용해 개폐 시 소음이 적으며, 가벼워 설치 후 관리가 쉽습니다.' },
      { title: '다양한 색상', body: '현장 마감에 맞춰 여러 색상 중 선택할 수 있습니다.' },
    ],
    uses: ['에너지 절약 설계 대상 건축물', '공장·창고 출입구', '상가·주택·차고'],
    specs: [
      { label: '슬랫', value: 'Pitch 80mm, 1.0T × 28mm AL6063 이중압출물(우레탄 충진)' },
      { label: '슬랫 (16mm형)', value: 'Pitch 72mm, AL 0.8T / 1.2T × 16mm AL6063 이중압출물(우레탄 충진)' },
      { label: '가이드레일', value: 'SUS 1.2T H/L' },
      { label: '하단', value: 'I BAR (16mm형 I 또는 T BAR)' },
      { label: '색상', value: '기본 회색·백색·아이보리 / 지정색 분체도장, 불소수지 도장(폭 8m 미만) 가능' },
    ],
    performance: [
      { slat: 'AL 1.0T × 20mm 단열', uValue: '0.995 W/㎡K', airtight: '1등급' }, // 성적서 CFEL-K-2025-00184-1 (2025-03-28, 기밀 0.04)
      { slat: 'AL 1.2T × 20mm 단열', uValue: '0.692 W/㎡K', airtight: '1등급' },
      { slat: 'AL 1.3T × 20mm 단열', uValue: '1.091 W/㎡K', airtight: '1등급' }, // 성적서 CFEL-K-2025-00920-1 (2025-11-14, 기밀 0.00)
      { slat: 'AL 1.0T × 28mm 단열', uValue: '1.233 W/㎡K', airtight: '1등급' },
    ],
    // 슬랫 2종: 카탈로그 p.14 「AL. 열관류율셔터」(28mm) + p.16 「AL. 압출(단열)셔터」(16mm)
    // p.16 도면의 슬랫 표기가 "AL 1.2T (이중압출, 우레탄 충진)"이라 단열셔터의 16mm형으로 묶음
    // 셔터의 구성: 협업 업체 상세 페이지 「제품구성요소 > 셔터의 구성」
    componentsHead: { en: 'SHUTTER PARTS', title: '셔터의 구성' },
    components: [
      { name: '가이드레일 + 슬랫 · 후면 부착', nameEn: 'REAR ATTACHMENT', body: '재질 SUS 1.2T / 1.5T, EGI 1.2T / 1.6T' },
      { name: '가이드레일 + 슬랫 · 측면 부착', nameEn: 'SIDE ATTACHMENT', body: '재질 SUS 1.2T / 1.5T, EGI 1.2T / 1.6T' },
      { name: '하단바 T 타입', nameEn: 'BOTTOM BAR · TYPE T', body: 'TYPE T' },
      { name: '하단바 I 타입', nameEn: 'BOTTOM BAR · TYPE I', body: 'TYPE I' },
    ],
    // 슬랫 종류: 협업 업체 상세 페이지 「SLAT의 종류」 — 이중압출 / 단열 두 계열 × 두께 4종
    slatGroups: [
      {
        name: '이중압출 슬랫',
        nameEn: 'AL EXTRUDED SLAT',
        body: 'AL6063 이중압출 슬랫입니다.',
        rows: [
          { thickness: '0.8T', total: '15mm', pitch: '72mm' },
          { thickness: '1.2T', total: '15mm', pitch: '72mm' },
          { thickness: '1.6T', total: '15mm', pitch: '72mm' },
          { thickness: '1.3T', total: '22.4mm', pitch: '75mm' },
        ],
      },
      {
        name: '단열 슬랫',
        nameEn: 'AL INSULATED SLAT',
        body: '이중압출 슬랫 속에 우레탄을 충진했습니다.',
        rows: [
          { thickness: '0.8T', total: '15mm', pitch: '72mm' },
          { thickness: '1.2T', total: '15mm', pitch: '72mm' },
          { thickness: '1.6T', total: '15mm', pitch: '72mm' },
          { thickness: '1.3T', total: '22.4mm', pitch: '75mm' },
        ],
      },
    ],
    certs: ['열관류율 1.233W/㎡K', 'AL 1.0T × 20mm 열관류율 0.995W/㎡K · 기밀성 1등급', 'AL 1.3T × 20mm 열관류율 1.091W/㎡K · 기밀성 1등급', '기밀성 1등급 시험성적서', '우레탄 시험성적서'],
    todo: [
      '슬랫 종류 표(협업 업체 자료): 전체두께 15mm — 카탈로그 p.16은 16mm, 두께 0.8/1.2T만 표기(1.6T·1.3T 없음) → 대한방화 기준 확인',
      '슬랫 종류 표에 카탈로그 p.14의 28mm(1.0T, 피치 80) 열관류율 슬랫이 없음 → 사양표에만 남김, 확인',
      '구조도 그림 표기가 카탈로그 p.16 도면과 다름(175 고강도 스프링·2T 철판·아연도금·무게임 옵션·가이드레일 0.5T 등) → 표기 확인·수정 필요',
      '받은 단열 SLAT 그림은 "AL 0.5T or 1.2T", 카탈로그 p.16은 "AL 0.8T or 1.2T" → 화면 카드는 카탈로그(0.8T) 기준, 그림 수정 필요',
      'p.16 「AL. 압출(단열)셔터」 본문에는 우레탄 언급이 없고 도면에만 "우레탄 충진" → 16mm형도 우레탄 충진인지 확인',
      '2026-12-09 받은 성적서 2종(건설화재에너지연구원 CFEL-K-2025-00184-1 · 00920-1, KS F 2278·2292, 시험체 2,000 × 2,000)은 의뢰자가 "(주)대주기업"이고 "홍보·선전·광고용 사용 불가" 단서가 있음 → 수치만 성능표에 반영, 성적서 번호·스캔 게시 여부 확인',
      '성적서 시료 구성: 레일 EGI 1.2T + 우레탄, 슬랫 AL 1.0T(1.3T) 이중압출 + 우레탄, 시험체 두께 22.4mm — 슬랫 이름은 20mm로 표기함(파일명 기준) → 확인',
    ],
  },
  {
    slug: 'al-wind',
    category: 'insulated-wind',
    name: '내풍압셔터',
    nameEn: 'AL. Wind Resistant Shutter',
    model: 'DOORS-4000',
    summary: '최대 57m/s 강풍을 견디는 윈드락 알루미늄셔터',
    // 출처: 카탈로그 p.15 + 협업 업체 「AL. 내풍압셔터」 상세 페이지(특징·제품구성요소)
    intro:
      '이중압출 슬랫과 윈드락, AL 내풍압 가이드레일로 45~57m/s의 풍압을 견디도록 설계한 알루미늄셔터입니다. 강한 역풍에도 정상 작동 상태를 유지하고, 악천후로부터 시설과 장비를 보호합니다.',
    features: [
      { title: '뛰어난 복원력', body: '부드럽게 열리고 멈추며 소음이 적고, 철제보다 풍압에 의한 복원력이 뛰어납니다.' },
      { title: '초대형 내풍압셔터 제작', body: '윈드락을 장착해 강한 풍압을 견디며, 최대 14m까지 초대형으로 제작할 수 있습니다.' },
      { title: '소음 및 이물질 차단', body: '금속 마찰 소음이 적고 세밀한 결합으로 먼지·이물질을 막습니다. 방음셔터 제작도 가능합니다.' },
    ],
    uses: ['발전소', '공장·기계반입실', '대형 물류창고·물류센터', '남부지방·해안가', '군부대', '백화점·상가·차고'],
    specs: [
      { label: '슬랫', value: 'Pitch 72mm, 1.2T × 16mm AL6063 이중압출물' },
      { label: '가이드레일', value: '150 × 5T AL6063 이중압출물 (16·20mm 슬랫) / 130 × 4T (20mm 슬랫)' },
      { label: '윈드락', value: 'AL6063 BEARING TYPE (10단마다 체결)' },
      { label: '하단', value: 'I BAR' },
      { label: '셔터박스', value: '600 ~ VAR.' },
      { label: '최대 크기', value: '폭 14m × 높이 12m (초대형 제작)' },
      { label: '24mm형 구성', value: '슬랫 AL6063 75.6 × 24mm 이중압출 1.3T · 레일 AL 160 × 99mm 5T · 하단바 85 × 85mm 1.3T · 윈드락 AL 100 × 29 × 18mm (5번째 슬랫부터 10단마다)' },
      { label: '24mm형 내풍압 시험', value: 'ASTM E-330, 127kgf/㎡(약 45m/s) 이상 없음 · Mock-up 7,200 × 6,500mm' },
      { label: '색상', value: '기본 회색·백색·아이보리 / 지정색 분체도장, 불소수지 도장(폭 8m 미만) 가능' },
    ],
    performance: [
      { slat: 'AL 1.2T × 16mm 내풍압', wind: '45 m/s' },
      { slat: 'AL 1.3T × 16mm 내풍압', wind: '57 m/s', airtight: '1등급' },
      { slat: 'AL 1.3T × 24mm 내풍압', wind: '45 m/s' }, // 한국유리 MOCK-UP LAB CUL1-00-M93, ASTM E-330, 127kgf/㎡ 이상 없음
    ],
    // 슬랫 종류: 협업 업체 「SLAT의 종류」 — 이중압출 × 두께 3종 (단열 슬랫은 내풍압단열셔터로)
    slatGroups: [
      {
        name: '이중압출 슬랫',
        nameEn: 'AL EXTRUDED SLAT',
        body: 'AL6063 이중압출 슬랫입니다.',
        rows: [
          { thickness: '1.2T', total: '15mm', pitch: '72mm' },
          { thickness: '1.6T', total: '15mm', pitch: '72mm' },
          { thickness: '1.3T', total: '22.4mm', pitch: '72mm' },
        ],
      },
    ],
    // 셔터의 구성: 협업 업체 「제품구성요소 > 셔터의 구성」 (3묶음 × 4) — 내풍압단열셔터와 공통
    componentsHead: { en: 'SHUTTER PARTS', title: '셔터의 구성' },
    components: WIND_SHUTTER_PARTS,
    certs: ['AL 1.2T × 16mm 45m/s 시험성적서', 'AL 1.3T × 16mm 57m/s · 기밀성 1등급', '방음 시험성적서'],
    todo: [
      '협업 업체 표: 이중압출 1.3T 피치 72mm (단열셔터 페이지 표는 75mm) → 확인',
      '전체두께 15mm(협업 업체) vs 16mm(카탈로그 p.15) 확인',
      '최대 크기 14m × 12m는 협업 업체 사진 표기 기준 → 대한방화 시공 가능 범위 확인',
      '내풍압 성능: 단가표 시험성적 스펙(2026-12-08 받음) 기준 1.2T×16mm 45m/s, 1.3T×16mm 57m/s로 반영 — 성적서 원본 받으면 시험성적서 구간 추가',
      '셔터의 구성 두 번째 가이드레일: 원자료에 설명 없음("GUIDE RAIL"만) → "AL 내풍압 가이드레일"로 임시 표기, 확인',
      '2026-12-09 받은 1.3T × 24mm 성적서(한국유리 MOCK-UP LAB, 2018-04-12)는 의뢰자가 "(주)대주기업" → 수치·구성만 반영, 성적서 번호 게시 여부 확인. 파일명은 22.4mm, 성적서 본문은 24mm라 본문 기준으로 씀',
    ],
  },
  {
    slug: 'al-wind-insulated',
    category: 'insulated-wind',
    name: '알루미늄 단열내풍압셔터', // 카탈로그명 '내풍압단열셔터' — 같은 구분 안의 스틸 제품과 소재로 구분되게 (2026-12-04)
    nameEn: 'AL. Insulated Wind Resistant Shutter',
    summary: '최대 57m/s 내풍압에 우레탄 단열까지 더한 셔터',
    intro:
      '우레탄을 충진한 20·28mm 슬랫에 윈드락을 더해 단열 성능과 50~57m/s 내풍압 성능을 함께 갖춘 알루미늄셔터입니다.',
    features: [
      { title: '최대 57m/s 내풍압', body: 'AL 1.2T × 20mm 슬랫 57m/s, 0.8T × 20mm 51m/s, 1.0T × 28mm 50m/s 시험 결과를 보유하고 있습니다.' },
      { title: '단열 + 내풍압', body: '열관류율 기준을 만족하는 우레탄 충진 슬랫으로 단열과 내풍압을 한 번에 해결합니다.' },
      { title: '윈드락 체결', body: '슬랫 10단마다 윈드락을 체결해 강풍에도 슬랫 이탈을 막습니다.' },
    ],
    uses: ['해수담수화·하수처리 시설', '물류센터·식품공장', '발전소', '해안가 시설'],
    specs: [
      { label: '슬랫', value: 'Pitch 80mm, 1.0T × 28mm AL6063 이중압출물(우레탄 충진)' },
      { label: '슬랫 (20mm형)', value: 'AL 0.8T / 1.2T × 20mm 내풍압단열 슬랫' },
      { label: '가이드레일', value: '150 × 4T AL6063 이중압출물 (150 × 100, 28mm 슬랫) / 130 × 4T·150 × 5T (20mm 슬랫)' },
      { label: '윈드락', value: 'AL6063 BEARING TYPE (83 × 35, 10단마다 체결)' },
      { label: '하단', value: 'I BAR' },
      { label: '색상', value: '기본 회색·백색·아이보리 / 지정색 분체도장, 불소수지 도장(폭 8m 미만) 가능' },
    ],
    performance: [
      { slat: 'AL 0.8T × 20mm 내풍압단열', wind: '51 m/s', uValue: '0.795 W/㎡K', airtight: '1등급' },
      { slat: 'AL 1.2T × 20mm 내풍압단열', wind: '57 m/s', uValue: '0.693 W/㎡K', airtight: '1등급' },
      { slat: 'AL 1.0T × 28mm 내풍압단열', wind: '50 m/s', uValue: '1.233 W/㎡K', airtight: '1등급' },
    ],
    // 슬랫 종류: 협업 업체 「AL. 내풍압셔터」 페이지의 단열 슬랫 표 (우레탄 충진 = 내풍압단열)
    slatGroups: [
      {
        name: '단열 슬랫',
        nameEn: 'AL INSULATED SLAT',
        body: '이중압출 슬랫 속에 우레탄을 충진했습니다.',
        rows: [
          { thickness: '1.2T', total: '15mm', pitch: '72mm' },
          { thickness: '1.6T', total: '15mm', pitch: '72mm' },
          { thickness: '1.3T', total: '22.4mm', pitch: '75mm' },
        ],
      },
    ],
    componentsHead: { en: 'SHUTTER PARTS', title: '셔터의 구성' },
    components: WIND_SHUTTER_PARTS,
    certs: ['AL 1.0T × 28mm 50m/s 시험성적서', 'AL 1.2T × 20mm 57m/s · 열관류율 0.693W/㎡K', '열관류율 1.233W/㎡K', '기밀성 1등급'],
    todo: [
      '용도 목록은 시공실적(다산 해수담수화, 인천 금곡동 푸드존, 영종도 하수처리장 = 단열내풍압)에서 뽑은 것 — 확인',
      '슬랫 종류 표(협업 업체: 1.2·1.6·1.3T, 15/22.4mm, 피치 72/75)와 카탈로그 슬랫(1.0T × 28mm, 피치 80) 다름 → 확인',
    ],
  },

  // ─────────────────────────── ⑶ 알루미늄셔터 ① 방범셔터 ───────────────────────────
  {
    slug: 'pipe-single',
    category: 'security',
    name: '싱글 스텐파이프셔터',
    nameEn: 'Stainless Pipe Shutter',
    summary: '부식에 강한 스테인리스 파이프 방범셔터',
    intro:
      '스테인리스 파이프를 엮은 방범셔터로, 열리면 수직으로 올라가 셔터박스 위에 나란히 겹쳐집니다. 오버헤드도어의 장점을 살리면서 작은 박스 공간에도 설치할 수 있습니다.',
    features: [
      { title: '내부식성', body: '스테인리스 소재라 습기·염분이 많은 환경에서도 오래 씁니다.' },
      { title: '작은 박스 공간', body: '파이프가 셔터박스 상부에 병렬로 겹쳐져 설치 공간이 작습니다.' },
      { title: '개방감', body: '파이프 사이로 안이 보여 닫혀 있어도 답답하지 않습니다.' },
    ],
    uses: ['하수종말처리장', '빗물펌프장', '해안가', '원자력발전소', '지하주차장 출입구'],
    specs: [],
    todo: ['파이프 규격(지름·두께)·최대 사이즈 자료 없음'],
  },
  {
    slug: 'pipe-double',
    category: 'security',
    name: '이중 스텐파이프셔터',
    nameEn: 'Double Stainless Pipe Shutter',
    // 출처: 카탈로그 '이중 스텐파이프 셔터' 페이지 (특징·용도)
    summary: '작은 박스 공간에 설치하는 스테인리스 파이프 방범셔터',
    intro:
      '열리면 수직으로 올라가 셔터박스 상부에 병렬로 겹쳐지는 스테인리스 파이프셔터입니다. 기존 오버헤드도어의 장점을 살리면서 작은 박스 공간으로도 설치할 수 있는 새로운 타입의 도어입니다.',
    features: [
      { title: '수직 상승·병렬 적층', body: '개폐 시 수직으로 올라가 셔터박스 상부에 병렬로 겹쳐집니다.' },
      { title: '작은 박스 공간', body: '오버헤드도어의 장점은 살리고, 작은 셔터박스 공간에도 설치할 수 있습니다.' },
      { title: '내부식성', body: '부식에 강한 스테인리스라 습기·염분이 많은 시설에 적합합니다.' },
    ],
    uses: ['하수종말처리장', '빗물펌프장', '해안가', '원자력발전소'],
    specs: [],
    todo: [
      '카탈로그의 싱글·이중 페이지 설명이 같음 — "이중"의 차이(파이프 배열·강도·간격 등)와 규격(지름·두께·최대 사이즈) 확인 필요',
      '요약·소개 문구는 카탈로그 문장을 다듬은 [가안]',
    ],
  },
  {
    slug: 'steel-security',
    category: 'security',
    name: '철재방범셔터',
    nameEn: 'Steel Security Shutter',
    summary: '스텐판 슬랫으로 방범과 방화를 함께하는 셔터',
    intro:
      '방화문과 방화셔터의 이중 구조를 하나의 셔터 시스템으로 통합한 스테인리스 판 셔터입니다. 건축물 내부 면적을 최대한 활용할 수 있습니다.',
    features: [
      { title: '방범·방화 통합', body: '방화문 + 방화셔터 이중 구조를 셔터 하나로 해결합니다.' },
      { title: '공간 활용', body: '좁은 통로, 비상계단, 백화점 에스컬레이터 주변에 효과적입니다.' },
    ],
    uses: ['상가·점포', '창고 출입구', '좁은 통로·비상계단'],
    specs: [],
    todo: ['카탈로그에는 "스텐판 방범 및 방화셔터"로만 소개 — 철재방범셔터와 같은 제품인지, 슬랫 소재(스텐/철재) 확인'],
  },
  {
    slug: 'wave',
    category: 'security',
    name: '웨이브셔터',
    nameEn: 'Wave Shutter',
    summary: '물결무늬 파이프로 매장을 보여주는 방범셔터',
    intro:
      '물결형 파이프를 그물처럼 엮은 개폐식 방범셔터입니다. 기존 슬랫·직선형 그릴셔터와 다른 디자인으로, 영업이 끝난 뒤에도 매장 안 제품과 디스플레이를 보여줍니다.',
    features: [
      { title: '완벽한 방범', body: '물결형 파이프를 상하좌우로 견고하게 결속해 외부에서 훼손하기 어렵습니다.' },
      { title: '광고 효과', body: '야간·휴일에도 매장 내부가 보여 디스플레이 효과가 이어집니다.' },
      { title: '경제성', body: '연결고리 파손과 파이프 유동 문제를 개선해 고장 없이 오래 씁니다.' },
    ],
    uses: ['상가·점포', '고급주택', '빌딩 로비'],
    specs: [{ label: '웨이브 파이프', value: 'Ø13.8' }],
  },
  {
    // 2026-12-08 방범셔터 하위 메뉴 「알루미늄」 추가 — 카탈로그 자료가 없어 문구는 모두 [가안]
    slug: 'al-security',
    category: 'security',
    name: '알루미늄 방범셔터',
    nameEn: 'Aluminum Security Shutter',
    summary: '가볍고 녹이 잘 슬지 않는 알루미늄 슬랫 방범셔터',
    intro: '알루미늄 슬랫으로 만든 방범셔터입니다. 철재보다 가벼워 부드럽게 여닫히고, 녹이 잘 슬지 않아 상가·점포와 건물 출입구에 두루 씁니다.',
    features: [
      { title: '가벼운 개폐', body: '알루미늄 슬랫이라 가볍고 개폐 소음이 적습니다.' },
      { title: '내부식성', body: '녹이 잘 슬지 않아 오래 깔끔하게 씁니다.' },
      { title: '깔끔한 외관', body: '매끈한 슬랫 표면이 건물 외관과 잘 어울립니다.' },
    ],
    uses: ['상가·점포', '사무실·건물 출입구', '창고 출입구'],
    specs: [],
    todo: ['카탈로그 자료 없음 — 슬랫 규격(두께·폭)·최대 사이즈·사진·특징 확인 필요 (요약·소개·특징 모두 [가안])'],
  },

  // ─────────────────────────── 스피드도어 · 오버헤드도어 ───────────────────────────
  {
    slug: 'speed-door',
    category: 'speed-door',
    name: '스피드도어',
    nameEn: 'Speed Door',
    model: 'DOORS-1100 (AUTO REPAIR TYPE)',
    summary: '부딪혀도 자동으로 복구되는 고속 개폐 도어',
    intro:
      '차량이 빈번하게 드나드는 물류센터·공장에 맞춘 고속 도어입니다. 작동 중 충돌하거나 외력이 가해져도 파손을 최소화하고, 다시 작동하면 시트가 레일로 자동 복구됩니다.',
    features: [
      { title: '자동 복구', body: '충돌로 시트가 레일에서 빠져도 재작동 시 스스로 제자리로 돌아옵니다.' },
      { title: '뛰어난 밀폐력', body: '스프링 가이드와 PVC 가이드로 틈새를 막아 냉난방 손실을 줄입니다.' },
      { title: '다양한 센서', body: '푸시버튼, 포토센서, 적외선센서, 루프센서, 리모컨 등 현장에 맞게 부착합니다.' },
      { title: '컬러 선택', body: '그레이·오렌지·블루 시트와 비전 시트를 조합할 수 있습니다.' },
    ],
    uses: ['물류센터', '공장', '클린룸·식품 공장 내부 구획'],
    specs: [
      { label: '도어 시트', value: 'POLYESTER 합성 2중 접직조물 0.9, 2.0THK / 선택: POLYESTER 방염시트(국민안전처고시 제2016-138호 방염코팅)' },
      { label: '도어 박스', value: 'SUS 또는 EGI · 600(W) × 360(H) / 640(W) × 440(H)' },
      { label: '가이드레일', value: 'AL 피막처리 / PVC 고강도 압출성형재' },
      { label: '모터', value: '1/2HP(0.43kW) · 1HP(0.75kW) · 2HP(1.5kW) — Made in Italy / Japan' },
      { label: '컨트롤', value: '단상 AC220V, 인버터 타입' },
      { label: '가이드레일 커버', value: 'SUS 1.2T H/L' },
      { label: '최소 확보 공간', value: '좌 200mm / 우(모터측) 450mm' },
    ],
    // 출처: 카탈로그 p.23 구성품 및 구성도 · 자동 복구 기능 · DOOR COLOR · SENSOR
    components: [
      { name: '모터', nameEn: 'MOTOR', body: '이탈리아·일본산 모터를 사용합니다.' },
      { name: '컨트롤', nameEn: 'CONTROL', body: '다양한 센서를 부착할 수 있습니다.' },
      { name: '알루미늄 가이드레일', nameEn: 'AL. GUIDE RAIL', body: 'AL 사이드 가이드 · 스프링 가이드 · 스프링 · PVC 가이드 · 투스(Tooth)로 구성됩니다.' },
    ],
    steps: {
      title: 'AUTO REPAIR',
      heading: '자동 복구 기능',
      items: [
        { title: '충돌', body: '차량·지게차 등이 닫힌 도어에 부딪힙니다.' },
        { title: '시트 이탈', body: '시트가 레일에서 빠져나가며 충격을 흘려 보내 파손을 줄입니다.' },
        { title: '자동 복구', body: '다시 작동하면 시트가 레일로 들어가 원래대로 돌아옵니다.' },
      ],
    },
    colors: [
      { name: '그레이', nameEn: 'GRAY', hex: '#8b9099' },
      { name: '오렌지', nameEn: 'ORANGE', hex: '#ee6a2c' },
      { name: '블루', nameEn: 'BLUE', hex: '#3d3fae' },
      { name: '비전 시트', nameEn: 'VISION SHEET', hex: '#e9eef3', vision: true },
    ],
    sensors: [
      { name: '푸시버튼', nameEn: 'PUSH BUTTON', body: '손으로 터치하여 열고 닫습니다.' },
      { name: '포토센서', nameEn: 'PHOTO SENSOR', body: '빛을 이용해 물체의 유무를 감지합니다.' },
      { name: '적외선센서', nameEn: 'INFRARED SENSOR', body: '원추형 영역 안의 물체를 감지해 도어를 작동합니다.' },
      { name: '루프센서', nameEn: 'LOOP SENSOR', body: '지면에 자기장을 형성해 물체를 감지하고 도어를 작동합니다.' },
      { name: '리모컨', nameEn: 'REMOTE CONTROL', body: '원격으로 도어를 작동합니다.' },
    ],
    certs: ['특허 제10-0698757호'],
    todo: [
      '특허 제10-0698757호의 권리자 확인(대한방화 특허인지 제조사 특허인지)',
      '최소 확보 공간: 카탈로그 p.23은 좌 200mm, 새로 받은 구성도 이미지는 좌 300mm → 어느 쪽이 맞는지 확인',
      '컨트롤 박스 전원: 카탈로그 "1차 전원 인입 단상 220V" / 구성도 이미지 "좌,우겸용 단상전원 220V" 표기 차이',
    ],
  },
  {
    slug: 'overhead-door',
    category: 'overhead-door',
    name: '오버헤드도어',
    nameEn: 'Overhead Door',
    model: 'DOORS-2000',
    summary: '단열·방음·내풍압을 갖춘 패널형 산업용 도어',
    // 출처: 카탈로그 p.24(소개·SPECIFICATION·아이콘 5종 = 특징 5개) · p.25(용도·도어의 우수성·보안과 디자인) · p.26(구성도·PANEL·DOOR OPEN TYPE)
    intro:
      '강도와 단열성이 우수하고 외관이 깔끔하며, 내식성과 내구성이 뛰어나 물류창고와 격납고 등에 많이 쓰이는 산업용 도어입니다. 용도에 따라 다양한 패널을 고를 수 있고, 카운터 밸런스 시스템으로 작동이 원활하고 조작이 편리합니다. 견고한 보안을 갖추면서 원하는 디자인에 맞춰 설계·제작할 수 있습니다.',
    features: [
      { title: '단열', body: '고밀도 폴리우레탄 또는 난연 2급 준불연 우레탄 패널로 외부의 찬 공기와 먼지를 막아 실내 작업 환경을 지킵니다.' },
      { title: '에너지 절감', body: '투시창으로 채광이 좋아 에너지 효율을 높일 수 있습니다.' },
      { title: '방음', body: '외부로부터 소음 전달을 줄입니다.' },
      { title: '정비 용이', body: '수동 작동도 가능하며 고장이 적고 수리가 간단합니다. 유지보수가 거의 필요 없습니다.' },
      { title: '안전', body: '도어 추락 방지기로 도어 추락에 의한 사고를 미리 막습니다.' },
    ],
    uses: ['물류창고·격납고', '소방서·발전소', '식음료·유제품·빙과류 제조·보관시설', '농수축산물 저온 저장시설', '과일 후숙시설', '해안가 등 강풍 노출 장소'],
    specs: [
      { label: '패널', value: '내·외부 0.5mm 아연도 강판 또는 0.5mm AL 강판, 엠보스 가공 / 폴리우레탄 충진(50·80T), FIBER GLASS(50·60T), FULL VISION(50T)' },
      { label: '단열재', value: '폴리우레탄(50·80T), 난연 2급(준불연 2급 우레탄 50·80T) — 시험성적서 보유' },
      { label: '트랙', value: '고내구성 아연도 철판' },
      { label: '웨더 실', value: '상부, 하부, 양측면' },
      { label: '채광창', value: '이중 아크릴 630 × 330 × 3T' },
      { label: '색상', value: 'WHITE, GRAY 외 다양한 색상' },
      { label: '열관류율', value: '50T 1.081W/㎡K (KS F 2278, 시험체 2,000 × 2,000mm) · 80T 0.605W/㎡K' },
      { label: '기밀성', value: '50T 0.25㎥/(h·㎡) — 1등급 (KS F 2292)' },
      { label: '준불연', value: '오버헤드도어용 우레탄 단열재 — 국토교통부 고시 제2023-24호 준불연재료 시험 적합' },
      { label: '내풍압', value: '45m/s 풍압에 견디는 구조 (내풍압 시험성적서 보유)' },
    ],
    // 구성품 사진: 카탈로그 p.24 하단 (구동부 · 조작 스위치)
    components: [
      { name: '구동부', nameEn: 'DRIVE UNIT', body: '카운터 밸런스 시스템으로 작동이 원활하며, 수동 체인으로도 열고 닫을 수 있습니다.' },
      { name: '조작 스위치', nameEn: 'PUSH BUTTON SWITCH', body: '열림(OPEN) · 정지(STOP) · 닫힘(CLOSE) 버튼으로 간단하게 조작합니다.' },
    ],
    // 투시창·색상: 협업 업체 오버헤드도어 상세 페이지 자료 (이미지 사용 허락 확인 필요)
    window: {
      title: '투시창',
      spec: '이중 아크릴 630 × 330 × 3T',
      body: '투시창으로 채광률을 높여 에너지 효율을 높이고, 견고한 보안을 유지하면서 미관도 살립니다.',
    },
    colors: [
      { name: '화이트', nameEn: 'WHITE', hex: '#f1f2f3' },
      { name: '그레이', nameEn: 'GRAY', hex: '#9ba1a8' },
    ],
    panels: [
      { name: '우레탄', nameEn: 'URETHANE', thickness: '50T', pitch: '480 / 530mm' },
      { name: '우레탄', nameEn: 'URETHANE', thickness: '80T', pitch: '480 / 530mm' },
      { name: '풀비전', nameEn: 'FULL VISION', thickness: '50T', pitch: '주문 가능' },
      { name: '파이버글라스', nameEn: 'FIBER GLASS', thickness: '50 · 60T', pitch: '550mm' },
    ],
    openTypes: [
      { name: '스탠다드', nameEn: 'STANDARD TYPE', headroom: '헤드룸 600mm', body: '가장 일반적인 방식으로 개폐되는 타입입니다.' },
      { name: '하이리프트', nameEn: 'HI-LIFT TYPE', headroom: '헤드룸 600mm 이상', body: '개구부 높이보다 적은 공간에 적용하는 타입입니다.' },
      { name: '풀버티컬', nameEn: 'FULL VERTICAL TYPE', headroom: '헤드룸 = 개구부 높이 + 500mm', body: '도어가 열릴 때 수직으로 올라가는 타입입니다.' },
    ],
    certs: ['내풍압 시험성적서(45m/s)', '열관류율 1.081W/㎡K (판넬 50T)', '기밀성 1등급 (판넬 50T)', '준불연 시험성적서 (우레탄 단열재)'],
    todo: [
      '협업 업체 상세 페이지의 최대 사이즈 "115,000(W) × 5,000(H)"는 115m라 오기로 보임(11,500?) → 확인 전까지 미표기',
      '협업 업체 이미지(패널·투시창·색상) 사용 허락 확인',
      'DOOR OPEN TYPE 설명 문구가 "HEAD ROOM이 OPEN HEIGHT + 600MM"로 그림 표기(HEAD ROOM : 600MM)와 다름 → 그림 기준으로 정리, 확인 필요',
      '2026-12-09 받은 성적서(KCL CT24-019842K 기밀 · CT24-019840K 열관류율, KCMIC KCM24-K0153 준불연)로 50T 열관류율을 카탈로그 0.785 → 성적서 1.081로 바꿈. 80T 0.605는 성적서 없음 → 확인',
      '위 성적서 3종 의뢰자가 "(주)대주기업"이고 "홍보·선전·광고용 사용 불가" 단서 → 수치만 사양에 반영, 번호·스캔 게시 여부 확인',
    ],
  },
  // ─────────────────────────── ⑹ 신제품 (2026-12-02 추가) ───────────────────────────
  {
    slug: 'steel-wind-insulated',
    category: 'insulated-wind',
    name: '스틸 단열내풍압셔터', // 구분 탭 이름(단열내풍압셔터)과 겹치지 않게 소재를 앞에
    nameEn: 'Double Steel Insulated Wind Resistant Shutter',
    summary: '이중스틸 칼라강판으로 단열과 50m/s 내풍압을 갖춘 셔터',
    // 출처: 신제품 안내 메일 + 「이중스틸 단열내풍압셔터 설명자료」 + SGS 시험성적서 2종
    intro:
      '칼라강판 0.5T 이중스틸 슬랫 속을 경질 폴리우레탄 폼으로 빈틈없이 채운 단열내풍압셔터입니다. 알루미늄 셔터보다 부식에 강하고 도장이 벗겨질 걱정이 적으며, 가격은 알루미늄 대비 약 70% 수준입니다.',
    features: [
      { title: '부식에 강한 이중스틸', body: '칼라강판 0.5T 이중스틸을 적용해 알루미늄보다 부식에 강하고 도장이 떨어질 우려가 없습니다.' },
      { title: '알루미늄 대비 약 70% 가격', body: '같은 성능의 알루미늄 셔터보다 합리적인 가격으로 설계에 반영할 수 있습니다.' },
      { title: '열관류율 0.815W/㎡K · 기밀 1등급', body: '슬랫 전체에 우레탄을 완전 충진해 측면만 채우는 방식보다 단열 성능이 뛰어납니다.' },
      { title: '내풍압 50m/s', body: 'KS F 2296 내풍압 시험 160등급(최대 1,600Pa, 약 51m/s)을 통과했습니다.' },
      { title: '간편한 시공', body: '조인트바를 볼트 없이 피스로 체결합니다.' },
    ],
    uses: ['물류센터·공장 출입구', '해안가 시설', '바람이 강한 지역의 외부 개구부'],
    specs: [
      { label: '슬랫 재질', value: '컬러강판(이중스틸) 0.5mm' },
      { label: '슬랫 높이', value: '98mm' },
      { label: '슬랫 두께', value: '16mm' },
      { label: '충전재', value: '경질 폴리우레탄 폼(PU Foam)' },
      { label: '표면마감', value: '분체도장 65μm' },
      { label: '프레임', value: 'Steel, 폭 50mm (시험체 기준)' },
      { label: '가이드레일', value: 'SUS 1.2T (시험체 도면 기준) · 측면 레일 140mm' },
      { label: '열관류율', value: '0.815 W/(㎡·K)' },
      { label: '기밀성(10Pa)', value: '0.00 ㎥/(h·㎡)' },
      { label: '내풍압', value: '160등급 · 최대 시험압력 1,600Pa (약 51.10m/s)' },
    ],
    colors: [
      { name: '그레이', nameEn: 'GRAY', hex: '#9a9da2' },
      { name: '그린 베이지', nameEn: 'GREEN BEIGE', hex: '#cdb98f' },
    ],
    colorsHead: {
      en: 'COLOR',
      title: '색상',
      lead: '기본 색상 외 다양한 컬러강판 적용 가능 (별도 협의)',
    },
    colorsInSpec: true,
    // 출처: 「이중스틸 단열내풍압셔터 설명자료」 비교표 — 원자료의 회사명(한국방화)은 제품명으로 바꿔 씀
    comparison: {
      title: '슬랫 전체가 빈틈없이 단열됩니다',
      lead: '측면만 채우는 단열셔터와 달리, 슬랫 속 전체에 우레탄을 완전히 충진합니다.',
      ours: { label: '스틸 단열내풍압셔터', caption: '슬랫 전체 우레탄 완전 충진' },
      others: { label: '타사 단열셔터', caption: '중앙부 단열재 미충진' },
      rows: [
        { item: '슬랫 충진 방식', ours: '슬랫 전체 우레탄 완전 충진', others: '측면부 충진 구조 (내부 미충진)' },
        { item: '가격 경쟁력', ours: '동급 대비 합리적인 가격', others: '상대적으로 높은 구매 비용' },
        { item: '내구성 · 내식성', ours: '컬러강판 특유의 우수한 내식성·내구성', others: '환경에 따라 부식 발생 가능' },
        { item: '유지관리', ours: '변형 및 손상에 강해 유지관리 용이', others: '변형 시 수리 및 교체 비용 발생 가능' },
        { item: '시공성', ours: '조인트바 볼트 없이 피스 체결', others: '볼트 체결 방식' },
        { item: '열관류율', ours: '0.815 W/(㎡·K)', others: '—' },
      ],
    },
    certs: [
      '열관류율·기밀성 시험성적서 (한국에스지에스, K-26-0560-R0)',
      '내풍압 시험성적서 160등급 (한국에스지에스, K-26-0561-R0)',
    ],
    reports: [
      {
        title: '열관류율 · 기밀성 시험',
        lab: '한국에스지에스(주) 건설시험연구원',
        accreditation: 'KOLAS 공인시험기관',
        reportNo: 'K-26-0560-R0',
        client: '주식회사 한국방화',
        subject: '98mm 스틸 단열(내풍압)셔터',
        method: 'KS F 2278:2017 (열관류율) · KS F 2292:2019 (기밀성)',
        testDate: '2026.10.21 ~ 2026.11.03',
        issueDate: '2026.11.12',
        specimen: '2,000 × 2,000mm, 프레임 Steel 폭 50mm',
        results: [
          { item: '열관류율', criterion: '측정불확도 0.022 (신뢰수준 약 95%, k=2)', time: 'KS F 2278', result: '0.815 W/(㎡·K)' },
          { item: '기밀성(10Pa)', criterion: '측정불확도 0.01 (신뢰수준 약 95%, k=2)', time: 'KS F 2292', result: '0.00 ㎥/(h·㎡)' },
        ],
        note: '이 성적서는 의뢰자가 제시한 시료 및 시료명에 한정된 결과로서 전체제품에 대한 품질을 보증하지 않습니다. (성적서 원문)',
        badge: '열관류율 0.815',
        columns: ['시험항목', '측정불확도', '시험방법', '결과'],
        scanPage: '1쪽',
      },
      {
        title: '내풍압 시험',
        lab: '한국에스지에스(주) 건설시험연구원',
        accreditation: 'KOLAS 공인시험기관',
        reportNo: 'K-26-0561-R0',
        client: '주식회사 한국방화',
        subject: '98mm 스틸 단열(내풍압)셔터',
        method: 'KS F 2296:2019 (등급: KS F 3117 창세트 인용)',
        testDate: '2026.11.03',
        issueDate: '2026.11.12',
        specimen: '2,000 × 2,000mm, 프레임 Steel 폭 50mm',
        results: [
          { item: '내풍압', criterion: '160등급 · 최대 시험압력 1,600Pa (약 163.26kgf/㎡)', time: '풍속 환산', result: '약 51.10m/s' },
        ],
        note: '이 성적서는 의뢰자가 제시한 시료 및 시료명에 한정된 결과로서 전체제품에 대한 품질을 보증하지 않습니다. (성적서 원문)',
        badge: '내풍압 160등급',
        columns: ['시험항목', '등급 · 시험압력', '구분', '결과'],
        scanPage: '1쪽',
      },
    ],
    todo: [
      '시험성적서 2종 의뢰인이 "(주)한국방화"로 되어 있음(대한방화 아님) → 사이트에 성적서 번호를 노출해도 되는지 확인',
      '설명자료 비교표의 열관류율 칸이 "기입 예정"으로 비어 있음 → 성적서 수치 0.815로 표기함',
      '최대 제작 크기 미기재 → 확인',
      '용도 목록은 안내 메일에 없어 임시로 작성 → 확인',
      '기존 알루미늄 내풍압단열셔터(al-wind-insulated)를 계속 둘지 확인',
      '기본 색상 외 컬러강판 색상은 별도 협의(설명자료) — hex는 화면 표시용 근사색',
      '제품 사진 없음 → 설명자료 PDF가 스캔 이미지라 고해상도 사진 요청',
      '시험성적서 원문에 "홍보, 선전, 광고 및 소송용으로 사용될 수 없음" 단서가 있음 → 사이트에 성적서 스캔·번호를 게시해도 되는지 반드시 확인',
      '비교 블록: 설명자료의 "타사 단열셔터" 비교를 그대로 옮김(원자료 회사명 "한국방화"는 제품명으로 바꿈) — 타사 비교 문구를 사이트에 써도 되는지 확인. 열관류율 칸은 원자료가 "기입 예정"이라 우리 쪽은 성적서 수치, 타사는 "—"',
      '슬랫 단면·비교 사진은 설명자료 PDF(스캔)에서 잘라낸 것 → 원본 사진 받으면 교체',
    ],
  },
  {
    slug: 'composite',
    category: 'fire',
    name: '복합셔터',
    nameEn: 'Composite Fire Shutter (Screen + Fire Door)',
    summary: '스크린방화셔터와 방화문이 한 세트로 함께 닫히는 셔터',
    // 출처: 신제품 안내 메일 + 「투시형 스크린 복합 방화셔터」 품질인정서(FDS-CDS26-0929-6)
    intro:
      '스크린방화셔터 안에 피난용 방화문을 함께 넣은 복합셔터입니다. 평상시에는 방화문이 열려 있다가, 화재 신호를 받으면 방화셔터와 방화문이 동시에 닫힙니다. 방화셔터 가까이에 방화문을 따로 두어야 하는 설계 부담을 한 번에 덜 수 있습니다.',
    maxSize: { width: 8000, height: 4000 },
    features: [
      { title: '셔터 + 방화문 일체형', body: '법적으로 방화셔터 3m 이내에 설치해야 하는 방화문을 셔터 레일 안에 함께 넣어, 별도 방화문 자리가 필요 없습니다.' },
      { title: '화재 시 동시 닫힘', body: '평상시 열려 있는 방화문이 화재 신호를 받으면 방화셔터와 함께 닫힙니다.' },
      { title: '60분 품질인정', body: '복합 방화셔터(CDS) 60분 품질인정을 받은 제품입니다.' },
      { title: '투시창 방화문', body: '방화문에 8mm 방화유리 투시창을 달아 문 너머를 확인할 수 있습니다.' },
    ],
    // 작동 순서 — 안내 메일 "평상시 열려 있다가 화재 시 동시에 닫힘" + 방화문은 피난용
    operation: {
      title: '작동 방식',
      items: [
        { title: '평상시', body: '스크린은 개구부 위 셔터박스 속에 감겨 있고, 같은 틀 안 오른쪽의 방화문은 열려 있어 통행에 지장이 없습니다.' },
        { title: '화재 감지', body: '감지기가 연기·열을 감지하면 수신반이 셔터와 방화문에 화재 신호를 보냅니다.' },
        { title: '동시 닫힘', body: '스크린이 개구부 전체 폭으로 하나처럼 내려오다가 방화문 쪽은 문 위에서 멈추고, 방화문도 함께 닫혀 하나의 면으로 방화구획을 완성합니다.' },
        { title: '피난', body: '셔터 안의 방화문은 손으로 밀어 열고 대피할 수 있으며, 지나간 뒤에는 닫힘장치(가스쇼바)로 다시 닫힙니다.' },
      ],
    },
    designNotes: [
      { title: '폭 6,000mm 이내 권장', body: '인정 크기는 너비 8,000mm까지지만, 가능하면 폭 6,000mm 이내로 구성하는 것이 좋습니다.' },
      { title: '배관·배선 공사 반영', body: '방화문이 평상시 열려 있다가 화재 신호를 받아 닫히므로 배관·배선 공사가 함께 필요합니다. 소방공사에 노무비와 자재비를 반영해 주세요.' },
      { title: '벽체 구성', body: '방화문이 열려 있는 쪽에 벽체가 있어야 합니다.' },
    ],
    uses: ['건축물 방화구획 개구부', '피난 동선이 필요한 복도·홀'],
    specs: [
      { label: '인정 크기', value: '너비 8,000mm 이내 × 높이 4,000mm 이내' },
      { label: '셔터면', value: '와이어글라스 코팅직물 0.7mm (보조슬렛 포함)' },
      { label: '감기샤프트', value: 'SGT275 114.3 × 2mm, 139.8 × 3.2mm' },
      { label: '셔터박스', value: '510 × 450mm, 전기아연도금 강판 1.55mm + 연기차단재 0.45mm' },
      { label: '고정 가이드레일', value: '120 × 71mm, 전기아연도금 강판 1.55mm + STS304 1.2mm + 연기차단재 0.45mm' },
      { label: '하단마감재', value: '65 × 45mm, STS304 1.5mm + SECC 1.55mm' },
      { label: '문짝', value: '950 × 2,100 × 40mm, 아연도금 강판 0.8mm + 종이하니컴 + 투시창 8mm' },
      { label: '문틀(선틀)', value: '150 × 80mm, 아연도금 강판 1.6mm + 발포가스켓' },
      { label: '닫힘장치', value: '가스쇼바 50kgf' },
      { label: '전동개폐기', value: '300kg' },
    ],
    certs: ['복합 방화셔터 품질인정서 60분 (FDS-CDS26-0929-6)'],
    reportsHead: { en: 'CERTIFICATION', title: '품질 인정' },
    reports: [
      {
        kind: 'cert',
        title: '복합 방화셔터 품질인정',
        lab: '한국건설기술연구원(KICT)',
        reportNo: 'FDS-CDS26-0929-6',
        client: '(주)현우엠앤에스',
        subject: '투시형 스크린 복합 방화셔터 (SCSFS-HW7)',
        method: '자동방화셔터 · 복합 방화셔터 [CDS] 60분',
        testDate: '2026.09.29',
        issueDate: '2031.09.28',
        specimen: '너비 8,000mm 이내 × 높이 4,000mm 이내 · 건축물의 방화구획 개구부',
        results: [
          { item: '인정내용', criterion: '복합 방화셔터 [CDS]', time: '60분', result: '인정' },
          { item: '유효기간', criterion: '2031년 9월 28일까지', time: '—', result: '유효' },
        ],
        note: '「건축법」 제52조의5에 의하여 품질인정자재등으로 인정 (인정서 원문). 진위 여부는 기업지원플러스(www.g4b.go.kr)에서 확인할 수 있습니다.',
        badge: '60분 인정',
        columns: ['구분', '내용', '시간', '결과'],
        scanPage: '1쪽',
      },
    ],
    todo: [
      '품질인정서 인정업체가 "(주)현우엠앤에스"(모델 SCSFS-HW7)로 되어 있음 → 대한방화 사이트에 인정번호를 노출해도 되는지, 제품명을 "투시형 스크린 복합방화셔터"로 쓸지 확인',
      '작동 방식 4단계 중 "화재 감지"(감지기·수신반)와 "피난"(손으로 밀어 열기) 설명은 일반적인 방화문 작동 기준으로 쓴 것 → 클라이언트 확인',
      '제품 사진·상세도(dwg) 이미지 변환본 요청',
      '품질 인정 블록에 인정서 스캔 노출 중 — 인정업체·대표자명·공장 주소가 함께 보임 → 노출 여부 확인',
    ],
  },
];

export const getCategory = (key: string | undefined) => {
  const k = key && LEGACY_CATEGORY[key] ? LEGACY_CATEGORY[key].category : key;
  return PRODUCT_CATEGORIES.find((c) => c.key === k);
};
export const getProduct = (slug: string | undefined) => PRODUCT_DETAILS.find((p) => p.slug === slug);
export const productsOf = (slugs: string[]) => slugs.map((s) => getProduct(s)!);
/** 제품이 속한 2단계 구분 (구분이 없는 카테고리면 undefined) */
export const groupOf = (category: CategoryInfo, slug: string) => category.groups?.find((g) => g.slugs.includes(slug));
/** 상세 URL — 제품이 하나뿐인 카테고리는 slug를 생략 */
export const productPath = (category: CategoryInfo, slug?: string) =>
  slug && category.slugs.length > 1 ? `/products/${category.key}/${slug}` : `/products/${category.key}`;
