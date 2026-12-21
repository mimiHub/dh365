'use client';

import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from '@/lib/router';
import {
  CASE_CATEGORY_OF,
  LEGACY_CATEGORY,
  PRODUCT_CATEGORIES,
  getCategory,
  getProduct,
  groupOf,
  productPath,
  type ProductCategory,
  type ProductDetail,
  type TestReport,
} from '../data/products';
import { COMPANY } from '../data/site';
import { Badge, Button, Media, SliderNav, Tabs, cx } from '../components/ui';
import { Contact } from '../sections/Contact';
import { SafetyBand, SafetyDetails } from './product/SafetyBand';
import { ProductTabBar } from './product/ProductTabBar';
import { ProductGallery } from './product/ProductGallery';
import { FeatureIcon } from './product/FeatureIcon';
import { SectionNav } from './product/SectionNav';
import { MOBILE, useMediaQuery } from '../hooks/useMediaQuery';
import { PRODUCT_GALLERY } from './product/galleryImages';
const steelShutterImg = '/images/product-steel-shutter.png';
const pipeSingleDetailImg = '/images/detail-pipe-single.jpg';
const pipeDoubleDetailImg = '/images/detail-pipe-double.jpg';
const speedDoorImg = '/images/product-speed-door.jpg';
const speedDoorRedImg = '/images/product-speed-door-red.jpg';
const steelBannerImg = '/images/banner-steel-shutter.jpg';
const overheadBannerImg = '/images/banner-overhead-door.jpg';
const overheadDoorImg = '/images/product-overhead-door.jpg';
const steelDrawingImg = '/images/drawing-steel-shutter.png';
const screenDrawingImg = '/images/drawing-screen-shutter.png';
const steelReportImg = '/images/report-steel-kict.jpg';
const speedMotorImg = '/images/component-speed-motor.jpg';
const steelTypeNormalImg = '/images/steel-type-normal.jpg';
const steelForming1Img = '/images/steel-forming-1.jpg';
const steelSlatImg = '/images/slat-steel.jpg';
const steelForming2Img = '/images/steel-forming-2.jpg';
const steelForming3Img = '/images/steel-forming-3.jpg';
const steelForming4Img = '/images/steel-forming-4.jpg';
const speedDrawingImg = '/images/drawing-speed-door.jpg';
const speedRepairImg = '/images/steps-speed-door-repair.jpg';
const overheadBandImg = '/images/band-overhead-warehouse.jpg';
const overheadDriveImg = '/images/component-overhead-drive.jpg';
const overheadSwitchImg = '/images/component-overhead-switch.jpg';
const overheadPanelImg = '/images/panel-overhead.jpg';
const overheadWindowImg = '/images/window-overhead.jpg';
const overheadWhiteImg = '/images/color-overhead-white.jpg';
const overheadGrayImg = '/images/color-overhead-gray.jpg';
const overheadDrawingImg = '/images/drawing-overhead-door.jpg';
const openStandardImg = '/images/opentype-standard.jpg';
const alInsulatedDrawingImg = '/images/drawing-al-insulated.jpg';
const steelWindSlatImg = '/images/slat-steel-wind-insulated.jpg'; // 단열내풍압셔터 슬랫 단면 (설명자료에서 잘라냄)
const compareOursImg = '/images/compare-steel-wind-ours.jpg';
const compareOthersImg = '/images/compare-steel-wind-others.jpg';
const compositeCertImg = '/images/composite-cert-sm.jpg'; // 복합셔터 품질인정서 — 2026-12-16 고객 요청: 세부 사양이 읽히지 않게 저해상도(폭 200px), 원본 보기 없음
const slatExtrudedSetImg = '/images/slat-al-extruded-set.jpg';
const partRailRearImg = '/images/part-al-rail-rear.jpg';
const partRailSideImg = '/images/part-al-rail-side.jpg';
const partBottomTImg = '/images/part-al-bottom-t.jpg';
const partBottomIImg = '/images/part-al-bottom-i.jpg';
const windExtrudedSetImg = '/images/slat-al-wind-extruded-set.jpg';
const windInsulatedSetImg = '/images/slat-al-wind-insulated-set.jpg';
const windRail1Img = '/images/part-wind-rail-1.jpg';
const windRail2Img = '/images/part-wind-rail-2.jpg';
const windRail3Img = '/images/part-wind-rail-3.jpg';
const windRail4Img = '/images/part-wind-rail-4.jpg';
const windLock1Img = '/images/part-windlock-1.jpg';
const windLock2Img = '/images/part-windlock-2.jpg';
const windLock3Img = '/images/part-windlock-3.jpg';
const windLock4Img = '/images/part-windlock-4.jpg';
const windGuideAImg = '/images/part-wind-guiderail-a.jpg';
const windGuideBImg = '/images/part-wind-guiderail-b.jpg';
const slatInsulatedSetImg = '/images/slat-al-insulated-set.jpg';
const openHiliftImg = '/images/opentype-hilift.jpg';
const openFullVerticalImg = '/images/opentype-fullvertical.jpg';
const speedControlImg = '/images/component-speed-control.jpg';
const speedGuideRailImg = '/images/component-speed-guiderail.jpg';
import s from './ProductPage.module.css';

// 상세 상단 갤러리 사진은 product/galleryImages.ts (제품별 여러 장)
const HERO_IMAGES: Partial<Record<ProductCategory, string>> = {
  fire: steelShutterImg, // 방화셔터 (스크린·철재·복합)
  'insulated-wind': '/images/card-wind-shutter.jpg', // 단열/내풍압셔터 — 내풍압셔터 시공 현장 (2026-12-21 요청)
  security: '/images/product-pipe-single.jpg', // 방범셔터 — 지하주차장 스텐파이프셔터 (2026-12-04: 예전 알루미늄셔터 사진이 단열내풍압과 비슷해 교체)
  'speed-door': speedDoorRedImg,
  'overhead-door': overheadDoorImg,
};
// 히어로 배너 전용 사진 — 가로로 긴 와이드 컷. 없으면 카드 사진(HERO_IMAGES)을 배너로도 씀
const BANNER_IMAGES: Partial<Record<ProductCategory, string>> = {
  fire: steelBannerImg, // 물류센터 철재방화셔터 (와이드)
  'insulated-wind': '/images/banner-wind-shutter.jpg', // 내풍압셔터 시공 현장 전경 (와이드, 2026-12-21 요청)
  security: '/images/product-pipe-double.jpg', // 방범셔터 — 상가 전면 이중 스텐파이프셔터 (와이드)
  'speed-door': speedDoorImg, // 물류센터 외벽 스피드도어 (와이드)
  'overhead-door': overheadBannerImg, // 물류창고 오버헤드도어 개방 (와이드)
};

// 제품 구조도(도면) — 있으면 사양표 옆에 나란히. caption은 도면 기준 치수 안내
// src가 없으면 같은 자리에 이미지 자리(placeholder)를 그림 — 이미지만 받으면 src 한 줄 추가로 끝
// wide: 가로로 긴 도면(정면도+입체도) → 박스 폭을 꽉 채움 (기본은 78%로 여백을 둠)
const DRAWINGS: Partial<Record<string, { src?: string; caption: string; title?: string; alt?: string; wide?: boolean }>> = {
  steel: { src: steelDrawingImg, caption: '예시 도면 · 개구부 3,000 × 3,000mm 기준' },
  // 구조가 같아 철재방화셔터 도면을 같이 씀 (슬랫 내부 충전재만 다름)
  'steel-insulated': { src: steelDrawingImg, caption: '예시 도면 · 개구부 3,000 × 3,000mm 기준 · 슬랫 내부 단열재 충진' },
  screen: { src: screenDrawingImg, caption: '예시 도면 · 개구부 3,000 × 3,000mm 기준' },
  'speed-door': {
    src: speedDrawingImg,
    wide: true,
    caption: '구성도 · 개구부 폭·높이는 현장에 맞춰 제작 (OPEN WIDTH / HEIGHT = VAR.)',
    title: '구성도 · 제품 사양',
    alt: '스피드도어 구성도 — 모터, 샤프트, 도어 시트, 비전 시트, 가이드레일, 컨트롤 박스, 포토센서, 하단바 위치',
  },
  'al-insulated': {
    src: alInsulatedDrawingImg,
    caption: '예시 도면 · 개구부 폭·높이는 현장에 맞춰 제작',
    alt: '알루미늄 단열셔터 구조도 — 브라켓, 셔터박스, 알루미늄 샤프트, 가이드레일, AL 슬랫, 하부 씰, 푸시버튼 스위치 위치',
  },
  // 단열내풍압셔터 — 도면(dwg) 이미지 받기 전까지 슬랫 단면 사진을 도면 자리에
  'steel-wind-insulated': {
    src: steelWindSlatImg,
    caption: '슬랫 단면 · 컬러강판 0.5mm 이중스틸 + 경질 폴리우레탄 폼 충진 (높이 98mm, 두께 16mm)',
    title: '슬랫 단면 · 제품 사양',
    alt: '단열내풍압셔터 슬랫 — 검은 컬러강판 두 장 사이를 베이지색 우레탄 폼이 빈틈없이 채운 단면',
  },
  // 복합셔터 — 도면 대신 작동 그림(OperationShowcase, SVG)을 이 자리에
  composite: {
    caption: '작동 예시 그림 · 실제 구성과 치수는 현장에 맞춰 설계',
    title: '작동 방식 · 제품 사양',
  },
  'overhead-door': {
    src: overheadDrawingImg, // wide 없음 → 박스 안 78%(최대 520px) + 여백
    caption: '구성도 · 개구부 폭·높이는 현장에 맞춰 제작 (OPEN WIDTH / HEIGHT = VAR.)',
    title: '구성도 · 제품 사양',
    alt: '오버헤드도어 구성도 — 드럼, 스프링, 샤프트, 모터, 수동 체인, 패널, 힌지·롤러, 채광창, 하부 실, 컨트롤 위치',
  },
};

// 비교 블록 사진 — [우리 제품, 비교 대상] 순서
const COMPARE_IMAGES: Partial<Record<string, [string, string]>> = {
  'steel-wind-insulated': [compareOursImg, compareOthersImg],
};

// 패널 종류 사진 (한 장) · 개폐 방식 그림 (openTypes와 같은 순서)
const PANEL_IMAGES: Partial<Record<string, string>> = {
  'overhead-door': overheadPanelImg,
};
// 카드마다 그림이 있는 경우(알루미늄 슬랫 단면) — panels와 같은 순서. 이게 있으면 왼쪽 큰 사진 대신 카드 위에 그림
const PANEL_CARD_IMAGES: Partial<Record<string, (string | undefined)[]>> = {
};
// 슬랫 계열 사진 — slatGroups와 같은 순서
const SLAT_GROUP_IMAGES: Partial<Record<string, string[]>> = {
  'al-insulated': [slatExtrudedSetImg, slatInsulatedSetImg],
  'al-wind': [windExtrudedSetImg],
  'al-wind-insulated': [windInsulatedSetImg],
};
// 투시창 사진 · 색상 실물(질감) 사진 — 색상 사진이 있으면 CSS 미니 도어 대신 사진 타일로
const WINDOW_IMAGES: Partial<Record<string, string>> = {
  'overhead-door': overheadWindowImg,
};
const COLOR_IMAGES: Partial<Record<string, string[]>> = {
  'overhead-door': [overheadWhiteImg, overheadGrayImg],
};
const OPEN_TYPE_IMAGES: Partial<Record<string, (string | undefined)[]>> = {
  'overhead-door': [openStandardImg, openHiliftImg, openFullVerticalImg],
};

// 형태 사진 — types와 같은 순서, 형태마다 여러 장이면 [닫힘 → 열림]처럼 화살표로 이어 보여줌
// 형태별 사진 — 한 형태에 여러 장이면 장마다 카드 한 장 (비상문 일체형: 닫힘 / 열림 → 카드 2장, 총 3장 같은 크기)
// 비상문 일체형(닫힘·열림 사진)은 인정제품이 없어 제거 (2026-12-04)
const STEEL_TYPE_IMAGES = [[{ src: steelTypeNormalImg }]];
const TYPE_IMAGES: Partial<Record<string, { src: string; caption?: string }[][]>> = {
  steel: STEEL_TYPE_IMAGES,
  'steel-insulated': STEEL_TYPE_IMAGES,
};
// 용도 카드 옆 슬랫 그림 (방화용·방범용이 같은 모양 슬랫이고 두께만 다름)
const USAGE_IMAGES: Partial<Record<string, string>> = {
  steel: steelSlatImg,
};
const STEEL_PRODUCTION_IMAGES = [steelForming1Img, steelForming2Img, steelForming3Img, steelForming4Img];
const PRODUCTION_IMAGES: Partial<Record<string, string[]>> = {
  steel: STEEL_PRODUCTION_IMAGES,
  'steel-insulated': STEEL_PRODUCTION_IMAGES,
};

// 내풍압 계열 공통 '셔터의 구성' 사진 (products.ts의 WIND_SHUTTER_PARTS 순서)
// 앞 3장은 배경까지 찍힌 사진 → cover(꽉 채움), 나머지는 흰 배경 누끼 → contain
const WIND_PART_IMAGES = [
  { src: windRail1Img, cover: true }, { src: windRail2Img, cover: true }, { src: windRail3Img, cover: true }, { src: windRail4Img },
  { src: windLock1Img }, { src: windLock2Img }, { src: windLock3Img }, { src: windLock4Img },
  { src: windGuideAImg }, { src: windGuideBImg }, { src: partBottomTImg }, { src: partBottomIImg },
];

// 구성품 사진 — products.ts의 components와 같은 순서. 비어 있으면 이미지 자리로 표시
// wide: 가로로 긴 사진(단면도+입체도 등) → 카드가 한 줄 전체를 차지
const COMPONENT_IMAGES: Partial<Record<string, ({ src: string; wide?: boolean; cover?: boolean } | undefined)[]>> = {
  'speed-door': [{ src: speedMotorImg }, { src: speedControlImg }, { src: speedGuideRailImg, wide: true }],
  'overhead-door': [{ src: overheadDriveImg }, { src: overheadSwitchImg }],
  'al-insulated': [{ src: partRailRearImg }, { src: partRailSideImg }, { src: partBottomTImg }, { src: partBottomIImg }],
  'al-wind': WIND_PART_IMAGES,
  'al-wind-insulated': WIND_PART_IMAGES,
};

// 제품 특징을 '사진 배경 띠 + 원형 아이콘'으로 보여줄 제품 — 배경 사진이 있으면 카드 대신 이 레이아웃
const FEATURE_BG: Partial<Record<string, string>> = {
  'overhead-door': overheadBandImg,
};
// 단계별 동작 그림(자동 복구 등) — 한 장짜리 일러스트
const STEP_IMAGES: Partial<Record<string, string>> = {
  'speed-door': speedRepairImg,
};

// 구조 상세 사진(부품·결속부 확대) — 있으면 '제품 특징'을 [사진 | 특징 목록]으로 배치
// 라벨: 사진 위에 번호 핀으로 표시할 지점 (x·y는 사진 기준 %)
const DETAIL_IMAGES: Partial<Record<string, { src: string; caption: string; pins?: { x: number; y: number; label: string }[] }>> = {
  'pipe-single': {
    src: pipeSingleDetailImg,
    caption: '스테인리스 파이프 + 연결 링크 결속 구조',
    pins: [
      { x: 50, y: 48.8, label: '스텐 파이프' },
      { x: 32.5, y: 58, label: '연결 링크' },
      { x: 11.5, y: 88.5, label: '엔드캡' },
    ],
  },
  'pipe-double': {
    src: pipeDoubleDetailImg,
    caption: '스테인리스 파이프 + 연결 로드 결속 구조',
    pins: [
      { x: 50, y: 51.5, label: '스텐 파이프' },
      { x: 32, y: 59, label: '연결 로드' },
      { x: 13.7, y: 94.7, label: '엔드캡' },
    ],
  },
};

// 시험성적서 스캔 이미지 — 키는 성적서 번호
const REPORT_IMAGES: Partial<Record<string, string>> = {
  '2020TSE0051-1-1': steelReportImg,
  'K-26-0560-R0': '/images/report-steel-wind-insulated.png', // 단열내풍압셔터 열관류율·기밀성 (1쪽)
  'K-26-0561-R0': '/images/report-steel-wind.png', // 단열내풍압셔터 내풍압 (1쪽)
  'FDS-CDS26-0929-6': compositeCertImg, // 복합셔터 품질인정서 (1쪽)
};

// 가로로 긴 사진을 정사각형·4:3 칸에 넣을 때 남길 위치 (기본은 가운데)
const IMAGE_POSITION: Partial<Record<string, string>> = {
  // 'overhead-door': '30% 50%',  ← 예: 왼쪽이 보이게
  'insulated-wind': '50% 12%', // 모바일(가로로 긴 카드)에서도 셔터가 보이게 위쪽 기준
};

const pad = (n: number) => String(n).padStart(2, '0');
const mm = (n: number) => n.toLocaleString('ko-KR');

/** '*강조*' 표기를 <em>으로 — 데이터에 HTML을 넣지 않고(dangerouslySetInnerHTML 없이) 강조만 표현 */
function Highlight({ text }: { text: string }) {
  // 쉼표 뒤에서 줄바꿈 — 문장이 '앞 구절, / 뒤 구절'로 나뉘어 읽히게 (쉼표는 남기고 뒤 공백만 줄바꿈으로)
  const lines = (part: string) =>
    part.split(/,\s*/).map((seg, j, arr) => (
      <Fragment key={j}>
        {seg}
        {j < arr.length - 1 && (
          <>
            ,<br />
          </>
        )}
      </Fragment>
    ));
  return (
    <>
      {text.split('*').map((part, i) => (i % 2 ? <em key={i}>{lines(part)}</em> : <Fragment key={i}>{lines(part)}</Fragment>))}
    </>
  );
}


// 화면에 떠 있는 제품 페이지 수 — 스크롤 앵커링 on/off 판단용 (아래 ProductPage의 effect 참고)
let productPagesMounted = 0;
// 카드 트랙의 마지막 스크롤 위치 — 카테고리를 바꾸면 페이지가 새로 그려져 트랙이 0(맨 앞)부터 시작하는데,
// 그러면 아래 '선택 카드 보이게' 이동이 매번 맨 앞에서 출발해 ‹ 를 눌러도 오른쪽으로 흘러가 보였음 → 직전 위치를 기억했다가 그려지자마자 복원
let lastTrackScroll = 0;

/**
 * 제품소개 페이지
 * [히어로: 제품소개] → [히어로에 걸친 카테고리 카드 ‹ ›] → [강조 문장] → [하위 탭: 구분·제품] → [선택한 제품 상세] → [견적상담]
 *
 * 카테고리 이동은 카드가 맡음(별도 탭 바 없음). 탭 바를 대메뉴 바로 밑에 두면
 * 대메뉴 호버 시 열리는 메가메뉴가 탭을 덮어서, 메뉴 영역을 하나로 정리함.
 *
 * 선택 상태를 useState가 아니라 URL(/products/aluminum/wave)에 둠:
 * 새로고침·공유·뒤로가기에도 같은 제품이 보이고, 메뉴에서 바로 특정 제품으로 들어올 수 있음.
 */
export function ProductPage() {
  const { category: catKey, slug } = useParams();
  const navigate = useNavigate();
  const track = useRef<HTMLUListElement>(null);
  const single = useMediaQuery(MOBILE); // 모바일: 카드 한 장씩

  const category = getCategory(catKey);
  // 선택 제품 → 그 제품이 속한 구분 순으로 정해짐 (하위 탭의 선택 상태도 URL 하나로 결정)
  const product = (slug && category?.slugs.includes(slug) ? getProduct(slug) : undefined) ?? (category && getProduct(category.slugs[0]));
  const group = category && product ? groupOf(category, product.slug) : undefined;
  const catIndex = PRODUCT_CATEGORIES.findIndex((c) => c.key === category?.key);

  // 스크롤 앵커링 끄기 (제품 페이지에 있는 동안만)
  // 카테고리를 바꾸면 주소의 [category]가 바뀌어 페이지가 통째로 다시 그려지는데, 브라우저의 '보던 위치 유지(scroll anchoring)'가
  // 사라지는 요소를 기준점으로 잡아 스크롤을 맨 위로 보내는 문제가 있었음 (예: 철재 → 알루미늄 화살표).
  // CSS로 특정 요소에만 끄면 교체되는 순간 규칙이 빠져서 실패 → 문서 스크롤러(html)에 직접 지정.
  // 카테고리를 바꾸면 이전 화면 정리와 새 화면 지정의 순서가 바뀔 수 있어서, '지금 떠 있는 제품 화면 수'로 판단
  // (이전 값을 저장했다 되돌리는 방식은 순서가 엇갈리면 새 화면에서 다시 켜져 버림)
  useEffect(() => {
    productPagesMounted += 1;
    document.documentElement.style.overflowAnchor = 'none';
    return () => {
      productPagesMounted -= 1;
      if (productPagesMounted === 0) document.documentElement.style.overflowAnchor = '';
    };
  }, []);

  /**
   * 카드 트랙 — 한 화면에 4장(CSS --visible). 넘치면 ‹ ›로 한 칸씩 이동.
   * PC·태블릿: 화살표는 '선택'이 아니라 '보기'를 옮김. 선택은 카드를 눌러서.
   * 모바일(한 장씩): 보이는 카드 = 선택된 카드. 화살표·스와이프가 곧 카테고리 선택
   *   (한 장만 보이는데 흐린 비선택 카드가 보이면 무엇이 선택됐는지 알 수 없어서)
   */

  // 한 칸 = 카드 폭 + 간격 (간격은 CSS에서 읽어 반응형 값과 어긋나지 않게)
  const step = (el: HTMLElement) => {
    const card = el.querySelector('li');
    return card ? card.getBoundingClientRect().width + (parseFloat(getComputedStyle(el).columnGap) || 0) : el.clientWidth;
  };
  const selectAt = useCallback(
    (i: number) => navigate(productPath(PRODUCT_CATEGORIES[i]), { replace: true, state: { keepScroll: true } }),
    [navigate],
  );
  // 화살표 = 이전/다음 카테고리 선택 (PC는 5장이 다 보이는 아코디언이라 '보기'만 옮길 일이 없음 → 모바일과 같은 동작)
  // 선택이 바뀌면 아래 effect가 그 카드가 보이게 스크롤
  const slide = (dir: 1 | -1) => selectAt(catIndex + dir);

  // 모바일 스와이프: 스크롤이 멈추면 화면에 스냅된 카드를 선택
  // (scrollend 이벤트는 사파리 지원이 늦어서, 마지막 scroll 이후 150ms 조용하면 멈춘 것으로 봄)
  useEffect(() => {
    const el = track.current;
    if (!el || !single) return;
    let timer: number | undefined;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const i = Math.round(el.scrollLeft / step(el));
        if (i !== catIndex && PRODUCT_CATEGORIES[i]) selectAt(i);
      }, 150);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener('scroll', onScroll);
    };
  }, [single, catIndex, selectAt]);

  // 새로 그려진 트랙을 직전 스크롤 위치로 즉시 되돌림 (화면에 그려지기 전, 아래 이동 effect보다 먼저 실행)
  // 이후 스크롤할 때마다 위치를 기억 — 다음 카테고리 화면이 이어받음
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    // behavior 'instant': 트랙 CSS의 scroll-behavior: smooth를 무시하고 바로 점프 (smooth면 0에서 흘러가 버림)
    el.scrollTo({ left: lastTrackScroll, behavior: 'instant' });
    // 위치는 스크롤 이벤트로만 기억 — 정리(cleanup) 때 저장하면 개발 모드의 두 번 그리기에서 복원 전 값(0)이 덮어씀
    const save = () => {
      lastTrackScroll = el.scrollLeft;
    };
    el.addEventListener('scroll', save, { passive: true });
    return () => el.removeEventListener('scroll', save);
  }, []);

  // 선택 카드가 보이는 범위 밖이면 보이게만 당겨 옴 (이미 보이면 그대로 — 화면이 괜히 움직이지 않게)
  // 카드 시작선(스냅 위치)에 딱 맞춰 이동: 왼쪽으로 벗어나면 그 카드가 첫 장, 오른쪽으로 벗어나면 그 카드가 마지막 장이 되게
  // scrollIntoView는 페이지 세로 스크롤까지 움직여서 트랙만 직접 스크롤
  useEffect(() => {
    const el = track.current;
    const item = el?.children[catIndex] as HTMLElement | undefined;
    if (!el || !item) return;
    const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const stepW = item.offsetWidth + gap;
    const start = catIndex * stepW; // 이 카드가 첫 장일 때의 스크롤 위치
    const max = el.scrollWidth - el.clientWidth;
    if (single) {
      el.scrollTo({ left: Math.min(start, max), behavior: 'smooth' }); // 한 장씩: 선택 카드에 딱 맞춤
      return;
    }
    const visible = Math.max(1, Math.round((el.clientWidth - pad * 2 + gap) / stepW));
    const first = Math.round(el.scrollLeft / stepW); // 지금 보이는 첫 장 번호
    if (catIndex < first) el.scrollTo({ left: start, behavior: 'smooth' });
    else if (catIndex > first + visible - 1) el.scrollTo({ left: Math.min((catIndex - visible + 1) * stepW, max), behavior: 'smooth' });
  }, [catIndex, single]);

  // 잘못된 카테고리 주소 → 첫 카테고리로 (Hook 호출이 모두 끝난 뒤에 분기해야 Hook 순서 규칙을 지킴)
  if (!category || !product) return <Navigate to={productPath(PRODUCT_CATEGORIES[0])} replace />;
  // 예전 카테고리 주소(/products/steel 등) → 새 주소로 (제품을 고르지 않았으면 예전 카테고리의 대표 제품)
  const legacy = catKey ? LEGACY_CATEGORY[catKey] : undefined;
  if (legacy) return <Navigate to={productPath(category, category.slugs.includes(slug ?? '') ? slug : legacy.slug)} replace />;

  // 카드·하위 탭 전환은 탭처럼 동작 → 기록을 쌓지 않고(replace) 스크롤도 유지
  const swap = { replace: true, state: { keepScroll: true } } as const;

  // 고를 제품이 둘 이상인 카테고리만 제품 탭 바
  const hasTabs = category.slugs.length > 1;
  const banner = BANNER_IMAGES[category.key] ?? HERO_IMAGES[category.key];

  return (
    <>
      <section className={s.hero} id="top" aria-labelledby="product-hero-title">
        <div className={cx(s.heroBg, banner && s.hasPhoto)} aria-hidden="true">
          {/* key: 카테고리가 바뀌면 사진을 새로 그려 줌 효과가 다시 재생되게 */}
          {banner && <img key={category.key} src={banner} alt="" />}
        </div>
        <div className={s.heroText}>
          <h1 id="product-hero-title" className={s.heroTitle}>제품소개</h1>
          <p className={s.heroEn}>Products</p>
        </div>
      </section>

      {/* 소개 영역(카테고리 카드 + 강조 문장)은 연회색 배경, 아래 상세는 흰 배경 — 배너 바로 밑에서 좌우로 갈라지는 어색함을
          배경 전환으로 '영역이 바뀐다'는 신호를 줘서 자연스럽게 이어 줌 */}
      <div className={s.introBand}>
        {/* 카테고리 카드 — 히어로 하단에 걸쳐 놓임. 선택한 카드만 설명이 열려 키가 커지고 테두리가 생김 */}
        <nav className={s.cardsWrap} aria-label="제품 분류">
          <ul ref={track} id="product-cards" className={s.cards}>
            {PRODUCT_CATEGORIES.map((c, i) => {
              const on = i === catIndex;
              return (
                <li key={c.key} className={s.cardItem}>
                  {/* 사진이 카드 전체, 글자는 아래 어두운 그라데이션 위. 5장 같은 폭 — 선택은 크기가 아니라 밝기·파란 테두리·파란 바로 표시 */}
                  <Link to={productPath(c)} {...swap} className={cx(s.card, on && s.cardOn)} aria-current={on ? 'page' : undefined}>
                    <Media className={s.cardMedia} src={HERO_IMAGES[c.key]} position={IMAGE_POSITION[c.key]} label={`IMAGE — ${pad(i + 1)}`} />
                    <span className={s.cardText}>
                      <span className={s.cardNo}>{pad(i + 1)}</span>
                      <span className={s.cardEn}>{c.labelEn}</span>
                      <strong className={s.cardName}>{c.label}</strong>
                      {/* 요약은 화면에서 숨김(카드 폭이 같아 글 양을 맞추려고) — 스크린리더는 읽음. 선택 카테고리 요약은 아래 강조 문장이 대신함 */}
                      <span className="sr-only">{c.summary}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {/* 넘기기 — 사이트 공통 슬라이더 컨트롤 [01 / 05 ‹ ›]. 숫자로 '뒤에 더 있음'을 알려 주고, 오른쪽 끝 카드는 일부만 보이게(CSS --visible 소수) */}
          <SliderNav
            className={s.cardsNav}
            current={catIndex}
            total={PRODUCT_CATEGORIES.length}
            onPrev={() => slide(-1)}
            onNext={() => slide(1)}
            prevDisabled={catIndex === 0}
            nextDisabled={catIndex === PRODUCT_CATEGORIES.length - 1}
            controls="product-cards"
            itemLabel="분류"
          />
        </nav>

        <p className={cx('container', s.highlight)}>
          <Highlight text={group?.highlight ?? category.highlight} />
        </p>
      </div>

      {/* 제품이 여럿인 카테고리(철재·알루미늄)는 회색 띠와 상세 경계에 전체 폭 제품 탭 */}
      {hasTabs && <ProductTabBar category={category} current={product.slug} />}

      {/* key: 제품이 바뀔 때 상세 영역을 새로 그려 등장 모션이 다시 재생되게 */}
      <ProductBody key={product.slug} product={product} />

      <Contact />
    </>
  );
}

function ProductBody({ product: p }: { product: ProductDetail }) {
  const ready = p.intro !== '';
  const drawing = DRAWINGS[p.slug];
  const detail = DETAIL_IMAGES[p.slug];
  // 갤러리 = 제품 사진 + 구조 상세 사진(있으면 2번째 장). 제품마다 따로 적지 않아 싱글·이중처럼 같은 종류는 항상 같은 구성
  const base = PRODUCT_GALLERY[p.slug] ?? [];
  const gallery = detail ? [...base.slice(0, 1), { src: detail.src, alt: `${p.name} 구조 상세 — ${detail.caption}`, fit: 'contain' as const }, ...base.slice(1)] : base;

  return (
    <div className={s.body}>
      {/* 모바일 전용: 스크롤하면 헤더 아래 붙는 구간 탭 — 아래 section들의 data-nav를 모아서 만듦 */}
      <SectionNav watch={p.slug} />

      {/* 개요 */}
      <section id="sec-overview" data-nav="개요" className={cx('container', s.overview)} aria-labelledby="product-name">
        <ProductGallery images={gallery} name={p.name} placeholder={`IMAGE — ${p.nameEn}`} />
        <div className={s.overviewText}>
          <p className="dh-eyebrow">{p.nameEn}</p>
          <h2 id="product-name" className={s.name}>{p.name}</h2>
          {p.model && <p className={s.model}>{p.model}</p>}
          <p className={s.intro}>{ready ? p.intro : '제품 상세 정보를 준비하고 있습니다. 사양과 견적은 상담으로 안내해 드립니다.'}</p>

          {p.maxSize && (
            <dl className={s.size}>
              <div>
                <dt>최대 폭</dt>
                <dd>{mm(p.maxSize.width)}<small>mm</small></dd>
              </div>
              <div>
                <dt>최대 높이</dt>
                <dd>{mm(p.maxSize.height)}<small>mm</small></dd>
              </div>
            </dl>
          )}

          {p.certs && (
            <ul className={s.certs} aria-label="인증·시험성적">
              {p.certs.map((c) => <li key={c}><Badge tone="accent">{c}</Badge></li>)}
            </ul>
          )}

          <div className={s.actions}>
            <Button href="#contact" arrow>견적문의</Button>
            {/* 같은 종류의 시공사례 게시판으로 (사례 분류가 있는 제품만) */}
            {CASE_CATEGORY_OF[p.slug] && (
              <Button href={`/cases/${CASE_CATEGORY_OF[p.slug]}`} variant="secondary" arrow>시공사례 보기</Button>
            )}
            {/* 모바일에서는 전화 아이콘 버튼으로 줄여 세 버튼이 한 줄에 들어가게 (2026-12-09) */}
            <Button href={`tel:${COMPANY.tel}`} variant="secondary" className={s.telBtn} aria-label={`전화 ${COMPANY.tel}`}>
              <svg className={s.telIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
              </svg>
              <span className={s.telNum}>{COMPANY.tel}</span>
            </Button>
          </div>
        </div>
      </section>

      {p.features.length > 0 && FEATURE_BG[p.slug] && !detail && <FeatureBand product={p} bg={FEATURE_BG[p.slug]!} />}
      {p.features.length > 0 && !(FEATURE_BG[p.slug] && !detail) && (
        <section id="sec-features" data-nav="특징" className={cx('container', s.block)} aria-labelledby="features-title">
          <BlockHead en="FEATURES" title="제품 특징" id="features-title" />
          {detail ? (
            // 구조 사진이 있으면: 왼쪽 사진(번호 핀) | 오른쪽 특징을 세로 목록으로
            <div className={s.featureSplit}>
              <figure className={s.detailFig}>
                {/* 바깥(detailImg)은 여백만, 안쪽(detailPhoto)은 사진과 같은 크기 — 핀 %가 사진 기준이라 여백을 바꿔도 위치가 안 어긋남 */}
                <div className={s.detailImg}>
                  <div className={s.detailPhoto}>
                    <img src={detail.src} alt={`${p.name} 구조 상세 — ${detail.caption}`} loading="lazy" />
                    {detail.pins?.map((pin, i) => (
                      <span key={pin.label} className={s.pin} style={{ left: `${pin.x}%`, top: `${pin.y}%` }} aria-hidden="true">
                        {i + 1}
                      </span>
                    ))}
                  </div>
                </div>
                {/* 카드 하단: [구조 상세 / 설명] — 구분선 — [① ② ③ 범례] (범례는 글자 길이대로 붙여 나열) */}
                <figcaption className={s.detailCap}>
                  <div className={s.detailTitle}>
                    <strong>구조 상세</strong>
                    <span>{detail.caption}</span>
                  </div>
                  {detail.pins && (
                    <ol className={s.pinLegend}>
                      {detail.pins.map((pin, i) => (
                        <li key={pin.label}>
                          <span className={s.pinNo}>{i + 1}</span>
                          {pin.label}
                        </li>
                      ))}
                    </ol>
                  )}
                </figcaption>
              </figure>
              <ol className={s.featureList}>
                {p.features.map((f, i) => (
                  <li key={f.title}>
                    {/* 2열 그리드: [아이콘 | 번호+제목 / 설명] — 아이콘이 두 행에 걸쳐 왼쪽에 고정 */}
                    <span className={s.featureIcon}><FeatureIcon title={f.title} /></span>
                    <h4 className={s.featureTitle}><span className={s.featureNo}>{pad(i + 1)}</span>{f.title}</h4>
                    <p className={s.featureBody}>{f.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <ol className={s.features}>
              {p.features.map((f, i) => (
                <li key={f.title} className={s.feature}>
                  <div className={s.featureHead}>
                    <span className={s.featureIcon}><FeatureIcon title={f.title} /></span>
                    <span className={s.featureNo}>{pad(i + 1)}</span>
                  </div>
                  <h4 className={s.featureTitle}>{f.title}</h4>
                  <p className={s.featureBody}>{f.body}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* 방화셔터 공통 안전장치 — 제품 특징 바로 아래에 [특허 출원 체크무늬 + 세부 안전 설계 띠] 한 쌍으로.
          화려한 그래픽을 페이지 중간으로 올려 위쪽(심플)·아래쪽(화려)으로 쏠리지 않게 함 */}
      {p.sharedSafety && (
        <>
          <SafetyBand />
          <SafetyDetails />
        </>
      )}

      {p.comparison && <ComparisonBlock product={p} />}

      {/* 형태가 하나뿐이고 용도 정보도 없으면(철재단열: 일반형만) 보여 줄 게 없어 구간째 생략 */}
      {(p.usages || (p.types?.length ?? 0) > 1) && <TypesBlock product={p} />}

      {/* 슬랫 종류가 있는 제품(알루미늄)은 '셔터의 구성'을 슬랫 종류 바로 다음에 — 같은 '제품 구성요소' 묶음 */}
      {p.components && !p.slatGroups && <ComponentsBlock product={p} />}
      {p.steps && <StepsBand product={p} />}

      {drawing ? (
        <>
          {/* 도면이 있는 제품: [구조도 | 사양표] → (색상·센서) → 아래에 설치 장소 */}
          <section id="sec-spec" data-nav="사양" className={cx('container', s.block)} aria-labelledby="spec-title">
            <BlockHead en="SPECIFICATION" title={drawing.title ?? '구조도 · 제품 사양'} id="spec-title" />
            {/* 도면 박스와 사양표의 높이를 맞춤: 그리드 행 높이(둘 중 큰 쪽)에 양쪽이 늘어남.
                그래서 도면 설명은 그리드 밖(아래)으로 뺌 — 안에 두면 설명 줄만큼 도면 쪽이 더 길어져 끝선이 어긋남 */}
            <div className={s.specDrawing}>
              {p.colorsInSpec && p.colors ? (
                <SlatShowcase product={p} src={drawing.src} />
              ) : p.operation ? (
                <OperationShowcase product={p} />
              ) : (
              <figure className={s.drawing} aria-describedby="drawing-note">
                {/* 도면은 글자가 작아서 원본 크기로 열어 볼 수 있게 링크. 이미지가 아직 없으면 같은 크기의 자리만 */}
                {drawing.src ? (
                  <a href={drawing.src} target="_blank" rel="noopener noreferrer" className={cx(s.drawingLink, drawing.wide && s.drawingWide)}>
                    <img src={drawing.src} alt={drawing.alt ?? `${p.name} 구조도 — 케이스, 감기샤프트, 슬랫, 가이드레일 등 부품 위치와 치수`} loading="lazy" />
                    <span className={s.drawingZoom}>크게 보기<span className="sr-only">(새 창)</span></span>
                  </a>
                ) : (
                  <Media className={s.drawingEmpty} label={`IMAGE — ${p.nameEn} 구성도`} />
                )}
              </figure>
              )}
              {p.specs.length > 0 && <SpecTable product={p} />}
            </div>
            <p id="drawing-note" className={s.drawingNote}>
              {drawing.caption}{p.maxSize && ` · 최대 ${mm(p.maxSize.width)} × ${mm(p.maxSize.height)}mm`}
            </p>
          </section>
          {p.panels && <PanelBlock product={p} />}
          {p.slatGroups && <SlatGroupsBlock product={p} />}
          {p.slatGroups && p.components && <ComponentsBlock product={p} />}
          {(p.window || (p.colors && !p.colorsInSpec) || p.sensors) && <OptionsBlock product={p} />}
          {p.openTypes && <OpenTypesBlock product={p} />}
        </>
      ) : (
        p.slatGroups ? (
          <>
            {/* 슬랫 종류가 있는 제품(내풍압 계열): [사양표 + 슬랫 두께표 | 슬랫 사진], 주요 설치 장소는 맨 아래 */}
            <SpecSlatBlock product={p} />
          </>
        ) : (p.specs.length > 0 || p.uses.length > 0) && (
          <section id="sec-spec" data-nav="사양" className={cx('container', s.block, s.specWrap)} aria-labelledby="spec-title">
            {p.specs.length > 0 && (
              <div>
                <BlockHead en="SPECIFICATION" title="제품 사양" id="spec-title" />
                <SpecTable product={p} />
              </div>
            )}
            {p.uses.length > 0 && (
              <div>
                <BlockHead en="APPLICATION" title="주요 설치 장소" id={p.specs.length ? undefined : 'spec-title'} />
                <ul className={s.uses}>
                  {p.uses.map((u) => <li key={u}>{u}</li>)}
                </ul>
              </div>
            )}
          </section>
        )
      )}
      {/* 도면 없는 제품도 슬랫 단면이 있으면 사양·설치장소 아래에 */}
      {!drawing && p.panels && <PanelBlock product={p} />}
      {!drawing && p.slatGroups && p.components && <ComponentsBlock product={p} />}

      {p.production && <ProductionBlock product={p} />}
      {p.designNotes && <DesignNotesBlock product={p} />}
      {p.reports && p.reports.length > 0 && <ReportsBlock reports={p.reports} head={p.reportsHead} />}

      {/* 주요 설치 장소 — 상세 맨 아래(상담 바로 위). 도면·슬랫이 없는 제품은 위에서 사양표 옆에 붙어 나옴 */}
      {(drawing || p.slatGroups) && p.uses.length > 0 && (
        <section id="sec-uses" data-nav="설치장소" className={cx('container', s.block)} aria-labelledby="uses-title">
          <BlockHead en="APPLICATION" title="주요 설치 장소" id="uses-title" />
          <ul className={s.uses}>
            {p.uses.map((u) => <li key={u}>{u}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * 시험성적서 — 핵심 결과는 표로 읽히게(텍스트), 원본 스캔은 이미지로(증빙).
 * 의뢰자·시험대상을 숨기지 않고 그대로 표기: 대한방화 명의가 아닌 성적서를 자사 인증처럼 보이게 하면 안 됨
 */
function ReportsBlock({ reports, head }: { reports: TestReport[]; head?: { en: string; title: string } }) {
  const [current, setCurrent] = useState(reports[0].reportNo);
  const r = reports.find((x) => x.reportNo === current) ?? reports[0];
  const idPrefix = useId();
  return (
    <section id="sec-report" data-nav={head ? '인정' : '성적서'} className={cx('container', s.block)} aria-labelledby="report-title">
      <BlockHead en={head?.en ?? 'TEST REPORT'} title={head?.title ?? '공인 시험성적서'} id="report-title" />
      {reports.length > 1 ? (
        <>
          <Tabs
            className={s.reportTabs}
            items={reports.map((x) => ({ value: x.reportNo, label: x.title }))}
            value={r.reportNo}
            onChange={setCurrent}
            label="시험성적서 선택"
            idPrefix={idPrefix}
          />
          <div role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={`${idPrefix}-tab-${r.reportNo}`}>
            <ReportBlock key={r.reportNo} report={r} />
          </div>
        </>
      ) : (
        <ReportBlock report={r} />
      )}
    </section>
  );
}

/** 성적서 한 장 — ReportsBlock 안에서 씀 (섹션·제목은 ReportsBlock이 그림) */
function ReportBlock({ report: r }: { report: TestReport }) {
  const img = REPORT_IMAGES[r.reportNo];
  // 모바일에서만 성적서 정보·결과표를 접어 둠 (PC는 CSS에서 항상 펼침) — 핵심(제목·적합·차열 그래프)은 늘 보임
  const [more, setMore] = useState(false);
  const detailId = `report-detail-${r.reportNo}`;
  // 품질인정서는 핵심만 (2026-12-16 고객 요청 — 인정서 세부 내용은 노출하지 않음)
  const meta: [string, string][] = r.kind === 'cert' ? [
    ['인정번호', r.reportNo],
    ['인정기관', r.lab],
    ['인정내용', r.method],
    ['유효기간', `${r.issueDate}까지`],
  ] : [
    ['시험기관', r.accreditation ? `${r.lab} · ${r.accreditation}` : r.lab],
    ['성적서 번호', r.reportNo],
    ['의뢰자', r.client],
    ['시험대상', r.subject],
    ['시험방법', r.method],
    ['시험체', r.specimen],
    ['시험일자', `${r.testDate} (발급 ${r.issueDate})`],
  ];
  return (
    <div id={detailId} className={cx(!more && s.reportClosed)}>
      {/* 두 줄 모두 좌우를 채워 균형: [스캔 | 성적서 정보] / [결과표 | 차열 온도] */}
      <div className={cx(s.reportHead, r.kind === 'cert' && s.reportHeadCert)}>
        {img && (
          <figure className={s.reportScan}>
            {r.kind === 'cert' ? (
              // 품질인정서: 원본 보기 없이 작은 저해상도 이미지만 — 양식·로고·직인만 알아볼 정도
              <div className={cx(s.drawingLink, s.certThumb)}>
                <img src={img} alt={`품질인정서 ${r.reportNo}`} loading="lazy" />
              </div>
            ) : (
              <a href={img} target="_blank" rel="noopener noreferrer" className={s.drawingLink}>
                <img src={img} alt={`시험성적서 ${r.reportNo} 원본 스캔 (${r.scanPage ?? '3쪽'})`} loading="lazy" />
                <span className={s.drawingZoom}>원본 보기<span className="sr-only">(새 창)</span></span>
              </a>
            )}
          </figure>
        )}
        <div>
          <p className={s.reportTitle}>
            {r.title} <Badge tone="solid">{r.badge ?? '60분 전 항목 적합'}</Badge>
          </p>
          {/* 모바일 전용 버튼: 펼쳐지는 내용이 항상 버튼 '아래'에 생겨야 눌렀을 때 변화가 보임 */}
          <div className={s.reportMore}>
            <Button variant="secondary" size="sm" aria-expanded={more} aria-controls={detailId} onClick={() => setMore((v) => !v)}>
              {more ? '시험 정보 접기' : '시험 정보·결과표 자세히 보기'}
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </Button>
          </div>
          <dl className={s.reportMeta}>
            {meta.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className={s.reportNote}>{r.note}</p>
        </div>
      </div>

      <div className={cx(s.reportBody, !r.heat && s.reportBodySingle)}>
        <table className={cx(s.spec, s.resultTable)}>
          <caption className="sr-only">{r.title} 시험결과</caption>
          <colgroup>
            <col className={s.colItem} />
            <col />
            <col className={s.colShort} />
            <col className={s.colShort} />
          </colgroup>
          <thead>
            <tr>
              {(r.columns ?? ['시험항목', '기준', '시간', '결과']).map((c) => <th key={c} scope="col">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {r.results.map((x, i) => {
              // 원본 성적서처럼 같은 시험항목(차염성·차열성)은 칸을 합침: 그룹의 첫 줄만 th를 그리고 rowSpan으로 늘림
              const first = i === 0 || r.results[i - 1].item !== x.item;
              const span = first ? r.results.slice(i).findIndex((y) => y.item !== x.item) : 0;
              const rows = span === -1 ? r.results.length - i : span;
              return (
                <tr key={i}>
                  {first && <th scope="rowgroup" rowSpan={rows}>{x.item}</th>}
                  <td>{x.criterion}</td>
                  <td className={s.nowrap}>{x.time}</td>
                  <td><span className={s.pass}>{x.result}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {r.heat && (
          <div className={s.heat}>
            {/* 머리: [온도계 아이콘 타일 | 영문 라벨 + 제목 + 설명 | 적합 배지] */}
            <div className={s.heatHead}>
              <span className={s.heatIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" /><path d="M12 9v7" /><path d="M17 5h3M17 9h2" />
                </svg>
              </span>
              <div className={s.heatHeadText}>
                <p className={s.heatEyebrow}>HEAT INSULATION</p>
                <p className={s.heatTitle}>차열성 · 비가열면 온도</p>
                <p className={s.heatSub}>가열 60분 시점, 불이 닿지 않는 반대면의 온도</p>
              </div>
              <Badge tone="solid">적합</Badge>
            </div>
            <div className={s.donuts}>
              <HeatDonut label="평균 온도" value={r.heat.avg} limit={r.heat.avgLimit} />
              <HeatDonut label="최고 측정점" value={r.heat.max} limit={r.heat.maxLimit} delay={200} />
            </div>
          </div>
        )}
      </div>

    </div>
  );
}

/** 화면에 들어왔는지 — 한 번 보이면 true로 고정 (차트 애니메이션 시작 신호) */
function useInView<T extends Element>(threshold = 0.4) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setInView(true); io.disconnect(); }
    }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

/**
 * 숫자 카운트업 — run이 true가 되면 0 → target까지 duration 동안 올라감
 * requestAnimationFrame: 브라우저가 화면을 그릴 때마다(보통 1초 60번) 콜백을 불러 줌 → setInterval보다 부드럽고, 탭이 안 보이면 자동으로 쉼
 * 동작 줄이기 설정이면 바로 최종값
 */
function useCountUp(target: number, run: boolean, duration = 1400, delay = 0) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    let raf = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now + delay;
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      setV(target * (1 - Math.pow(1 - p, 3))); // easeOutCubic — 처음엔 빠르고 끝에서 천천히 멈춤
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, duration, delay]);
  return v;
}

/**
 * 측정값이 기준 대비 어디쯤인지 도넛으로 — 숫자만 보는 것보다 '여유'가 한눈에 보임
 * SVG 원의 테두리(stroke)를 점선처럼 끊어 호를 그림: pathLength=100으로 두면 원 둘레가 100이 되어
 * stroke-dasharray="pct 100" = '앞 pct만큼 그리고 나머지는 빈칸' → 퍼센트를 그대로 넣으면 됨
 * 애니메이션: 화면에 들어오면 호가 0→pct로 그려지고(CSS transition), 가운데 숫자·%가 같은 속도로 카운트업(JS)
 */
function HeatDonut({ label, value, limit, delay = 0 }: { label: string; value: number; limit: number; delay?: number }) {
  const pct = Math.min(100, (value / limit) * 100);
  const gid = useId(); // 그라데이션 id — 도넛이 2개라 겹치지 않게
  const [ref, inView] = useInView<HTMLElement>();
  const shownValue = useCountUp(value, inView, 1400, delay);
  const shownPct = useCountUp(pct, inView, 1400, delay);
  return (
    <figure ref={ref} className={s.donut} data-in={inView || undefined} style={{ '--delay': `${delay}ms` } as CSSProperties}>
      <div className={s.donutChart} role="img" aria-label={`${label} ${value}℃, 기준 ${limit}℃의 ${Math.round(pct)}%`}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="var(--brand)" />
            </linearGradient>
          </defs>
          <circle className={s.donutTrack} cx="60" cy="60" r="50" pathLength={100} />
          {/* 기준선(100%) 바깥 눈금 — 링 둘레에 10% 간격 */}
          <circle className={s.donutTicks} cx="60" cy="60" r="58" pathLength={100} />
          {/* -90° 회전: SVG 원은 3시 방향에서 시작하므로 12시에서 시작하게 */}
          <circle
            className={s.donutFill}
            cx="60" cy="60" r="50" pathLength={100}
            stroke={`url(#${gid})`}
            style={{ '--pct': inView ? pct : 0 } as CSSProperties}
          />
        </svg>
        {/* 눈으로 보는 숫자는 카운트업, 스크린리더는 위 aria-label의 최종값을 읽음 */}
        <div className={s.donutCenter} aria-hidden="true">
          <strong>{shownValue.toFixed(1)}<small>℃</small></strong>
          <span>기준의 {Math.round(shownPct)}%</span>
        </div>
      </div>
      <figcaption className={s.donutCap}>
        <b>{label}</b>
        <span>기준 {limit}℃ 이하</span>
        <span><em>여유 {(limit - value).toFixed(1)}℃</em></span>
      </figcaption>
    </figure>
  );
}

/**
 * 제품 특징 — 사진 배경 띠 + 원형 아이콘 (카탈로그의 동그란 아이콘 배지를 키운 형태)
 * 사진 위에 네이비 그라데이션을 덮어 글자가 읽히게 하고, 아이콘은 반투명 유리 원 + 바깥 링
 */
function FeatureBand({ product: p, bg }: { product: ProductDetail; bg: string }) {
  return (
    <section id="sec-features" data-nav="특징" className={s.featureBand} aria-labelledby="features-title">
      <img className={s.featureBandBg} src={bg} alt="" aria-hidden="true" loading="lazy" />
      <div className={cx('container', s.featureBandInner)}>
        <div className={s.featureBandHead}>
          <p className={s.featureBandEn}>FEATURES</p>
          <h3 id="features-title" className={s.featureBandTitle}>제품 특징</h3>
        </div>
        <ol className={s.featureIcons}>
          {p.features.map((f, i) => (
            <li key={f.title} className={s.featureIconItem}>
              <span className={s.featureCircle} aria-hidden="true">
                <FeatureIcon title={f.title} />
              </span>
              <span className={s.featureIconNo}>{pad(i + 1)}</span>
              <h4 className={s.featureIconTitle}>{f.title}</h4>
              <p className={s.featureIconBody}>{f.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * 형태 + 용도 — 에디토리얼 레이아웃
 *  형태: 큰 사진 위에 큰 제목이 걸쳐 겹치고(음수 margin), 설명은 반대편 아래 작게. 두 번째 형태는 좌우 반전
 *  용도: [슬랫 그림 | 큰 두께 숫자 줄 2개] — 카드 대신 굵은 숫자와 가는 선으로
 */
function TypesBlock({ product: p }: { product: ProductDetail }) {
  const imgs = TYPE_IMAGES[p.slug] ?? [];
  const slatImg = USAGE_IMAGES[p.slug];
  // 모바일 슬라이더 (PC는 3열 그리드라 화살표 숨김) — 생산 공정 슬라이더(ProductionBlock)와 같은 방식
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const trackId = useId();
  const total = p.types?.reduce((n, _x, i) => n + (imgs[i]?.length || 1), 0) ?? 0;
  // 형태가 하나뿐이면(철재: 비상문 일체형 제거 2026-12-04) 형태 카드 없이 용도 중심으로 — 일반형은 설명 문장에만
  const single = total === 1 && !!p.usages;
  const go = (i: number) => {
    const n = Math.max(0, Math.min(total - 1, i));
    setIndex(n);
    const el = track.current;
    const item = el?.children[n] as HTMLElement | undefined;
    if (el && item) el.scrollTo({ left: item.offsetLeft - el.offsetLeft, behavior: 'smooth' });
  };
  // 손으로 밀어 넘겨도 번호가 따라오게
  const onScroll = () => {
    const el = track.current;
    const first = el?.children[0] as HTMLElement | undefined;
    if (!el || !first) return;
    const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0');
    setIndex(Math.round(el.scrollLeft / step));
  };
  return (
    <section id="sec-types" data-nav={single ? '용도' : '형태·용도'} className={cx('container', s.block, s.typesSection)} aria-labelledby="types-title">
      {single && p.usages ? (
        // 형태가 하나뿐일 때(철재: 비상문 일체형 제거 2026-12-04) — 용도 중심 [사진 | 제목·설명 + 방화용·방범용 두 칸]. 일반형은 설명 문장에만
        <div className={s.useSplit}>
          <div className={s.useSplitImg}>
            {imgs[0]?.[0] ? (
              <img src={imgs[0][0].src} alt={`${p.name} 설치 모습`} loading="lazy" />
            ) : (
              <Media className={s.typeMediaEmpty} label="IMAGE" />
            )}
          </div>
          <div>
            <p className="dh-eyebrow">SHUTTER USAGE</p>
            <h3 id="types-title" className={s.useSplitTitle}>용도에 맞는 슬랫 두께로</h3>
            <p className={s.useSplitDesc}>
              개구부 전체를 슬랫으로 막는 일반형으로 시공하고,
              <br className={s.brPc} />{' '}
              용도(방화·방범)에 따라 슬랫 두께만 달리합니다.
            </p>
            <div className={s.useSplitCards}>
              {p.usages.map((u) => <UsageCard key={u.nameEn} u={u} />)}
            </div>
          </div>
        </div>
      ) : (
      <>
      {/* 머리: [빨간 점 + 큰 영문 제목 | 오른쪽 설명] */}
      <div className={s.typeIntro}>
        <div>
          {/* 사이트 공통 머리 스타일: 파란 영문 eyebrow + 굵은 한글 제목 (영문 대문자 큰 제목은 사이트 톤과 안 맞아서) */}
          <p className="dh-eyebrow">SHUTTER TYPES</p>
          <h3 id="types-title" className={s.typeIntroTitle}>
            형태에 맞게,
            <br />
            용도에 맞게
          </h3>
        </div>
        <p className={s.typeIntroDesc}>
          {p.name}는 현장 개구부에 맞춰 형태를 고르고, 용도(방화·방범)에 따라 슬랫 두께를 정합니다.
        </p>
      </div>
      <p className={s.typeCardsLabel}>({p.types?.map((x) => x.name).join(" · ")})</p>
      {/* 카드 줄 — 두 번째 카드 뒤에 브랜드 색 블록(::before)이 화면 오른쪽 끝까지 깔림 */}
      <div className={s.typeCardsWrap}>
        <ul ref={track} id={trackId} className={s.typeCards} onScroll={onScroll}>
          {p.types?.flatMap((x, i) => {
            const set = imgs[i]?.length ? imgs[i] : [undefined];
            return set.map((img, j) => (
              <li key={`${x.nameEn}-${j}`} className={s.typeCard2}>
                <div className={s.typeCardImg}>
                  {img ? <img src={img.src} alt={`${p.name} ${x.name}${img.caption ? ` — ${img.caption}` : ''}`} loading="lazy" /> : <Media className={s.typeMediaEmpty} label={`IMAGE — ${x.nameEn}`} />}
                </div>
                <p className={s.typeCardEn}>{`Type ${pad(i + 1)} · ${x.nameEn}`}</p>
                <h4 className={s.typeCardName}>{x.name}{set.length > 1 && <span className={s.typeCardStep}>{pad(j + 1)}</span>}</h4>
                <p className={s.typeCardBody}>{img?.caption ?? x.body}</p>
              </li>
            ));
          })}
        </ul>
      </div>
      {total > 1 && (
        <div className={s.typeNav}>
          <SliderNav current={index} total={total} onPrev={() => go(index - 1)} onNext={() => go(index + 1)} prevDisabled={index === 0} nextDisabled={index >= total - 1} controls={trackId} itemLabel="형태" />
        </div>
      )}
      </>
      )}
      {!single && p.usages && (
        // 용도: 머리(가운데) → [방화용 카드 | 슬랫 그림 | 방범용 카드] — 슬랫이 가운데라 두 카드가 같은 높이로 마주 봄
        <div className={s.usageEd}>
          <div className={s.usageEdHead}>
            <p className="dh-eyebrow">USAGE</p>
            <h4 className={s.usageEdTitle}>용도에 따라 두께를 고릅니다</h4>
          </div>
          <div className={s.usageEdGrid}>
            {p.usages.map((u, i) => (
              <Fragment key={u.nameEn}>
                {i === 1 && slatImg && (
                  <figure className={s.usageEdFig}>
                    <img src={slatImg} alt={`${p.name} 슬랫 — ${p.usages!.map((x) => `${x.name} ${x.spec}`).join(', ')}`} loading="lazy" />
                    <figcaption>SLAT</figcaption>
                  </figure>
                )}
                <UsageCard u={u} right={i === 1} />
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const usageSvg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const USAGE_ICONS: Record<'fire' | 'security', ReactNode> = {
  fire: usageSvg(<path d="M12 21c-3.9 0-7-2.8-7-6.5 0-2.6 1.6-4.4 3-6 .4 1.6 1.4 2.5 2.2 2.8C10 8.6 11 5.5 14 3c.2 3 1.7 4.6 3 6.2 1.2 1.5 2 3.1 2 5.3 0 3.7-3.1 6.5-7 6.5Z" />),
  security: usageSvg(<><path d="M12 3 5 6v5.5c0 4.2 2.9 7.9 7 9.5 4.1-1.6 7-5.3 7-9.5V6l-7-3Z" /><rect x="9" y="11" width="6" height="5" rx="1" /><path d="M10.2 11V9.6a1.8 1.8 0 0 1 3.6 0V11" /></>),
};

type Usage = NonNullable<ProductDetail['usages']>[number];
/** 용도 카드 — 아이콘·이름 / 큰 두께 숫자 / 항목. right면 오른쪽 정렬(가운데 슬랫을 마주 보게) */
function UsageCard({ u, right }: { u: Usage; right?: boolean }) {
  return (
    <article className={cx(s.usageEdCard, u.icon === 'fire' && s.usageEdFire, right && s.usageEdRight)}>
      <div className={s.usageEdName}>
        <span className={s.usageEdIcon} aria-hidden="true">{USAGE_ICONS[u.icon]}</span>
        <div>
          <p className={s.usageEn}>{u.nameEn}</p>
          <p className={s.usageEdLabel}>{u.name}</p>
        </div>
      </div>
      <p className={s.usageEdSpec}>
        <span className="sr-only">{u.specLabel} </span>
        {u.spec.replace(/^EGI\s*/, '')}
        <small>{u.spec.match(/^EGI/) ? 'EGI' : ''}</small>
      </p>
      <ul className={s.usageEdItems}>
        {u.items.map((it) => <li key={it}>{it}</li>)}
      </ul>
    </article>
  );
}

/** 생산 설비 — 제목 띠 + 사진 4장 그리드 */
function ProductionBlock({ product: p }: { product: ProductDetail }) {
  const imgs = PRODUCTION_IMAGES[p.slug] ?? [];
  const pr = p.production!;
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [atEnd, setAtEnd] = useState(false); // 한 화면에 3장이 보이면 4장 중 2번째부터 이미 끝 → 다음 버튼 비활성
  const trackId = useId();

  // 화살표로 카드 한 장씩 이동 — 목록만 가로로 스크롤(페이지 세로 스크롤은 그대로)
  const go = (i: number) => {
    const n = Math.max(0, Math.min(imgs.length - 1, i));
    setIndex(n);
    const el = track.current;
    const item = el?.children[n] as HTMLElement | undefined;
    if (el && item) el.scrollTo({ left: item.offsetLeft - el.offsetLeft, behavior: 'smooth' });
  };
  // 손으로 밀어서 넘겨도 번호가 따라오게
  const onScroll = () => {
    const el = track.current;
    const first = el?.children[0] as HTMLElement | undefined;
    if (!el || !first) return;
    const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0');
    setIndex(Math.round(el.scrollLeft / step));
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  };
  useEffect(onScroll, []); // 처음 그릴 때 끝인지(카드가 화면에 다 들어오는지) 확인

  return (
    <section id="sec-production" data-nav="생산" className={cx('container', s.block)} aria-labelledby="production-title">
      <div className={s.prodHead}>
        <BlockHead en="PRODUCTION" title={pr.title} id="production-title" />
        <p className={s.productionBody}>{pr.body}</p>
      </div>
      {/* 카드: 흰 사진 상자가 회색 판 위로 반쯤 올라탄 모양 (회색 판은 사진 중간부터) */}
      <ul ref={track} id={trackId} className={s.prodTrack} onScroll={onScroll}>
        {imgs.map((src, i) => {
          const st = pr.steps?.[i];
          return (
            <li key={src} className={s.prodCard}>
              <div className={s.prodImg}>
                <img src={src} alt={`${p.name} 슬랫 생산 — ${st?.title ?? `공정 ${i + 1}`}`} loading="lazy" />
              </div>
              <p className={s.prodNo}>STEP {pad(i + 1)}</p>
              <h4 className={s.prodTitle}>{st?.title ?? `공정 ${i + 1}`}</h4>
              {st && <p className={s.prodBody}>{st.body}</p>}
              <span className={cx(s.prodDot, i === index && s.prodDotOn)} aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none"><path d="M7.5 4.5 13 10l-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
            </li>
          );
        })}
      </ul>
      <div className={s.prodNav}>
        <SliderNav
          current={index}
          total={imgs.length}
          onPrev={() => go(index - 1)}
          onNext={() => go(index + 1)}
          prevDisabled={index === 0}
          nextDisabled={atEnd || index >= imgs.length - 1}
          controls={trackId}
          itemLabel="공정"
        />
      </div>
    </section>
  );
}

/** 구성품 — 사진 카드 3장 (영문 라벨 + 이름 + 한 줄 설명) */
function ComponentsBlock({ product: p }: { product: ProductDetail }) {
  const imgs = COMPONENT_IMAGES[p.slug] ?? [];
  const list = p.components!.map((c, i) => ({ ...c, img: imgs[i] }));
  // group이 있으면 같은 group끼리 묶어 소제목 + 카드 줄, 없으면 한 줄
  const groups = list.reduce<{ title?: string; items: typeof list }[]>((acc, c) => {
    const last = acc[acc.length - 1];
    if (last && last.title === c.group) last.items.push(c);
    else acc.push({ title: c.group, items: [c] });
    return acc;
  }, []);
  return (
    <section id="sec-components" data-nav="구성품" className={cx('container', s.block)} aria-labelledby="components-title">
      <BlockHead en={p.componentsHead?.en ?? 'COMPONENTS'} title={p.componentsHead?.title ?? '구성품'} id="components-title" />
      {groups.map((g, gi) => (
        <div key={gi} className={s.componentGroup}>
          {g.title && <h4 className={s.componentGroupTitle}>{g.title}</h4>}
          <ul className={cx(s.components, g.items.length >= 4 && s.componentsFour)}>
            {g.items.map((c, ci) => (
              // 같은 이름의 부품이 두 번 나올 수 있어(내풍압 가이드레일 2종) 순번을 함께 키로
              <li key={`${ci}-${c.nameEn}`} className={cx(s.component, c.img?.wide && s.componentWide)}>
                <Media className={cx(s.componentImg, c.img?.cover && s.componentImgCover)} src={c.img?.src} alt={`${p.name} ${c.name}`} label={`IMAGE — ${c.nameEn}`} />
                <div className={s.componentText}>
                  <p className={s.componentEn}>{c.nameEn}</p>
                  <h5 className={s.componentName}>{c.name}</h5>
                  <p className={s.componentBody}>{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/**
 * 단계별 동작(자동 복구) — 회색 전체 폭 띠: [제목 + 그림 1장] 아래에 01→02→03 단계를 화살표로 연결.
 * 그림은 3단계가 한 장에 그려진 일러스트라, 단계 글을 그림의 세 칸과 같은 3열로 맞춤
 */
function StepsBand({ product: p }: { product: ProductDetail }) {
  const st = p.steps!;
  const img = STEP_IMAGES[p.slug];
  return (
    <section className={s.stepsBand} aria-labelledby="steps-title">
      <div className="container">
        <BlockHead en={st.title} title={st.heading} id="steps-title" />
        <Media className={s.stepsImg} src={img} alt={`${p.name} ${st.heading} — ${st.items.map((x) => x.title).join(' → ')}`} label={`IMAGE — ${st.title}`} />
        {/* 그림에 이미 01·02·03 번호와 화살표가 있으면 아래 목록의 번호 원·연결선은 숨기고 그림의 세 칸 아래에 글만 맞춤 */}
        <ol className={cx(s.steps, img && s.stepsUnderImg)}>
          {st.items.map((x, i) => (
            <li key={x.title} className={s.step}>
              <span className={s.stepNo}>{pad(i + 1)}</span>
              <h4 className={s.stepTitle}><span className={s.stepTag}>{pad(i + 1)}</span>{x.title}</h4>
              <p className={s.stepBody}>{x.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * 옵션 묶음 — [투시창] [도어 색상] [센서] 중 있는 것만 2열로.
 * 색상은 실물 질감 사진(COLOR_IMAGES)이 있으면 사진 타일, 없으면 CSS로 그린 미니 도어 견본
 */
function OptionsBlock({ product: p }: { product: ProductDetail }) {
  const colorImgs = COLOR_IMAGES[p.slug];
  return (
    <section id="sec-options" data-nav="옵션" className={cx('container', s.block, s.options)} aria-label="투시창·색상·센서 옵션">
      {p.window && (
        <div>
          <BlockHead en="WINDOW" title={p.window.title} />
          <figure className={s.windowFig}>
            <Media className={s.windowImg} src={WINDOW_IMAGES[p.slug]} alt={`${p.name} ${p.window.title} — 패널에 끼운 사각 채광창`} label="IMAGE — WINDOW" />
            <figcaption>
              <span className={s.headroom}>{p.window.spec}</span>
              <p className={s.optionsLead}>{p.window.body}</p>
            </figcaption>
          </figure>
        </div>
      )}
      {p.colors && !p.colorsInSpec && (
        <div>
          <BlockHead en={p.colorsHead?.en ?? 'DOOR COLOR'} title={p.colorsHead?.title ?? '도어 색상'} />
          {colorImgs ? (
            <>
              <p className={s.optionsLead}>엠보스 가공 강판으로 질감이 살아 있습니다.</p>
              <ul className={s.colorTiles}>
                {p.colors.map((c, i) => (
                  <li key={c.nameEn}>
                    <img src={colorImgs[i]} alt={`${c.name} 패널 표면 질감`} loading="lazy" />
                    <span><b>{c.name}</b> {c.nameEn}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className={s.optionsLead}>{p.colorsHead?.lead ?? '시트 색상을 고르고, 투명한 비전 시트를 조합할 수 있습니다.'}</p>
              <ul className={s.colors}>
                {p.colors.map((c) => (
                  <li key={c.nameEn} className={s.color}>
                    {/* 미니 도어: 프레임 안에 시트 색, 비전 시트는 반투명 창으로 */}
                    <span className={cx(s.swatch, c.vision && s.swatchVision)} style={{ '--sheet': c.hex } as CSSProperties} aria-hidden="true">
                      <span className={s.swatchWindow} />
                    </span>
                    <b>{c.name}</b>
                    <span>{c.nameEn}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {p.sensors && (
        <div>
          <BlockHead en="SENSOR" title="센서 · 조작 장치" />
          <ul className={s.sensors}>
            {p.sensors.map((x) => (
              <li key={x.nameEn} className={s.sensor}>
                <span className={s.sensorIcon} aria-hidden="true">{SENSOR_ICONS[x.nameEn] ?? SENSOR_ICONS.DEFAULT}</span>
                <div>
                  <h4 className={s.sensorName}>{x.name} <span>{x.nameEn}</span></h4>
                  <p className={s.sensorBody}>{x.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/**
 * 작동 쇼케이스 (operation) — 도면 자리에 [셔터+방화문 SVG 그림 | 아래 단계 버튼]
 *  단계(0 평상시 · 1 화재 감지 · 2 동시 닫힘 · 3 피난)에 따라 스크린이 내려오고 방화문이 닫히는 모습을 CSS 전환으로 보여 줌
 *  구조(2026-12-09 고객 피드백·시험 영상): 한 틀 안에 셔터박스가 전체 폭을 덮고 스크린 하나가 전체 폭으로 내려옴.
 *  방화문은 정면 오른쪽 1/3. 스크린이 하나처럼 내려오다가 왼쪽 2/3은 바닥까지, 방화문 쪽은 문 위에서 멈춤
 *  처음엔 자동으로 넘어가고, 단계를 누르면 자동 넘김을 멈춤 (동작 줄이기 설정이면 자동 넘김 없음)
 */
function OperationShowcase({ product: p }: { product: ProductDetail }) {
  const op = p.operation!;
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setStep((i) => (i + 1) % op.items.length), 3200);
    return () => window.clearInterval(t);
  }, [auto, op.items.length]);
  const pick = (i: number) => {
    setAuto(false);
    setStep(i);
  };
  const cur = op.items[step];
  return (
    <figure className={s.opShow} data-step={step} aria-describedby="drawing-note">
      <div className={s.opStage}>
        <span className={s.opBadge}>{op.title}</span>
        <svg className={s.opSvg} viewBox="0 0 640 360" role="img" aria-label={`${p.name} ${cur.title} — ${cur.body}`}>
          <defs>
            {/* 셔터면: 가로 슬랫 줄무늬(윗면 밝게·아랫면 그늘) + 위→아래 은은한 음영 */}
            <pattern id="op-weave" width="12" height="10" patternUnits="userSpaceOnUse">
              <rect width="12" height="10" fill="#dfe4ea" />
              <rect width="12" height="2" fill="#f4f6f8" />
              <rect y="8" width="12" height="2" fill="#b9c1cb" />
            </pattern>
            <linearGradient id="op-shade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0a2a66" stopOpacity=".08" />
              <stop offset="1" stopColor="#0a2a66" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* 천장 · 바닥 · 양옆 벽체 */}
          <line x1="16" y1="22" x2="624" y2="22" className={s.opLine} />
          <line x1="16" y1="330" x2="624" y2="330" className={s.opLine} />
          <rect x="16" y="22" width="24" height="308" className={s.opWall} />
          <rect x="560" y="22" width="64" height="308" className={s.opWall} />
          <text x="592" y="200" className={s.opLabel} textAnchor="middle">벽체</text>
          {/* 감지기 + 신호선(셔터박스·방화문 닫힘장치로) */}
          <circle cx="592" cy="40" r="7" className={s.opDetector} />
          <circle cx="592" cy="40" r="7" className={s.opPulse} />
          <path d="M592 48 V 76 H 562" className={s.opSignal} />
          {/* 하나의 사각형 틀: 셔터박스가 전체 폭을 덮고, 스크린이 하나처럼 내려오다가 방화문 쪽은 문 위에서 멈춤 (시험 영상 기준) */}
          <rect x="40" y="22" width="520" height="308" className={s.opFrame} />
          <clipPath id="op-open">
            <path d="M50 62 H550 V100 H392 V330 H50 Z" />
          </clipPath>
          <g clipPath="url(#op-open)">
            <g className={s.opScreen}>
              <rect x="50" y="62" width="500" height="268" fill="url(#op-weave)" />
              <rect x="50" y="62" width="500" height="268" fill="url(#op-shade)" />
              <rect x="50" y="322" width="342" height="8" className={s.opBottom} />
              <rect x="392" y="92" width="158" height="8" className={s.opBottom} />
              {/* 큰 셔터 커튼의 오른쪽 테두리 — 셔터와 함께 오르내림 */}
              <line x1="391" y1="62" x2="391" y2="330" className={s.opSplit} />
            </g>
          </g>
          <rect x="43" y="25" width="514" height="37" rx="2" className={s.opBox} />
          <text x="300" y="48" className={s.opLabelOnBox} textAnchor="middle">스크린 방화셔터</text>
          <rect x="43" y="62" width="7" height="268" className={s.opRail} />
          <rect x="550" y="62" width="7" height="268" className={s.opRail} />
          {/* 방화문: 정면 오른쪽 1/3, 문 위 여백까지만 스크린이 내려옴. 스크린과 방화문 사이에 벽 없음. 열림 = 오른쪽 경첩 쪽으로 접혀 좁게 */}
          <g className={s.opDoor}>
            <rect x="392" y="102" width="158" height="228" className={s.opLeaf} />
            <rect x="452" y="128" width="44" height="60" rx="2" className={s.opGlass} />
            <rect x="402" y="206" width="16" height="5" rx="2" className={s.opHandle} />
          </g>
          {/* 피난 표시 */}
          <g className={s.opExit}>
            <path d="M408 300 H 536" className={s.opArrow} />
            <path d="M524 290 L 538 300 L 524 310" className={s.opArrow} />
          </g>
        </svg>
      </div>
      <figcaption className={s.opBar}>
        <ol className={s.opSteps}>
          {op.items.map((x, i) => (
            <li key={x.title}>
              <button type="button" className={s.opStep} aria-pressed={i === step} onClick={() => pick(i)}>
                <span className={s.opStepNo}>{pad(i + 1)}</span>
                {x.title}
              </button>
            </li>
          ))}
        </ol>
        <p className={s.opDesc} aria-live="polite">{cur.body}</p>
      </figcaption>
    </figure>
  );
}

/** 설계 시 유의사항 — 번호 붙은 카드 3열 */
function DesignNotesBlock({ product: p }: { product: ProductDetail }) {
  return (
    <section id="sec-notes" data-nav="설계" className={cx('container', s.block)} aria-labelledby="notes-title">
      <BlockHead en="DESIGN GUIDE" title="설계 시 유의사항" id="notes-title" />
      <ol className={s.notes}>
        {p.designNotes!.map((x, i) => (
          <li key={x.title} className={s.note}>
            <span className={s.noteNo}>{pad(i + 1)}</span>
            <h4 className={s.noteTitle}>{x.title}</h4>
            <p className={s.noteBody}>{x.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * 슬랫 쇼케이스 (colorsInSpec) — 도면 자리에 한 장으로:
 *  배경 = 선택한 색으로 칠한 셔터면(CSS 줄무늬), 그 위에 슬랫 단면 사진을 원형 확대(설명자료의 돋보기 모티프)로 띄움
 *  아래 = 색상 선택 버튼 → 셔터면 색이 바뀜. 치수는 작은 태그로
 */
function SlatShowcase({ product: p, src }: { product: ProductDetail; src?: string }) {
  const colors = p.colors!;
  const [pick, setPick] = useState(0);
  const c = colors[pick];
  const sizes = p.specs.filter((x) => ['슬랫 높이', '슬랫 두께'].includes(x.label));
  return (
    <figure className={s.showcase} style={{ '--sheet': c.hex } as CSSProperties} aria-describedby="drawing-note">
      <div className={s.showStage}>
        {/* 셔터면: 위 박스 + 양옆 가이드레일 + 색 슬랫 */}
        <div className={s.showFace} aria-hidden="true">
          <span className={s.showBox} />
          <span className={s.showSlats} />
        </div>
        {src && (
          <a href={src} target="_blank" rel="noopener noreferrer" className={s.showLens}>
            <img src={src} alt={`${p.name} 슬랫 단면 — 컬러강판 사이를 우레탄 폼이 빈틈없이 채운 모습`} loading="lazy" />
            <span className="sr-only">슬랫 단면 크게 보기 (새 창)</span>
          </a>
        )}
        <span className={s.showLensTag}>슬랫 단면</span>
        {sizes.length > 0 && (
          <dl className={s.showSizes}>
            {sizes.map((x) => (
              <div key={x.label}>
                <dt>{x.label.replace('슬랫 ', '')}</dt>
                <dd>{x.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <figcaption className={s.showBar}>
        <div className={s.showBarHead}>
          <span className="dh-eyebrow">{p.colorsHead?.en ?? 'COLOR'}</span>
          <b>{c.name}</b>
        </div>
        <div className={s.showPicker} role="radiogroup" aria-label={`${p.name} 색상 선택`}>
          {colors.map((x, i) => (
            <button
              key={x.nameEn}
              type="button"
              role="radio"
              aria-checked={i === pick}
              className={s.showChip}
              onClick={() => setPick(i)}
            >
              <span className={s.showChipDot} style={{ '--sheet': x.hex } as CSSProperties} aria-hidden="true" />
              {x.name}
            </button>
          ))}
        </div>
        {p.colorsHead?.lead && <p className={s.showNote}>{p.colorsHead.lead}</p>}
      </figcaption>
    </figure>
  );
}

/**
 * 비교 — 위: [우리 제품 카드(파란 윗선) | 비교 대상 카드(회색)] 사진 + 한 줄 요약
 *        아래: 항목별 비교표 (우리 제품 열만 강조색)
 * 모바일: 카드는 세로로 쌓고, 표는 그대로 3열(항목 열을 좁힘)
 */
function ComparisonBlock({ product: p }: { product: ProductDetail }) {
  const c = p.comparison!;
  const [oursImg, othersImg] = COMPARE_IMAGES[p.slug] ?? [];
  const heads = [
    { ...c.ours, img: oursImg, ours: true },
    { ...c.others, img: othersImg, ours: false },
  ];
  return (
    <section id="sec-compare" data-nav="비교" className={cx('container', s.block)} aria-labelledby="compare-title">
      <BlockHead en="COMPARISON" title={c.title} id="compare-title" />
      {c.lead && <p className={s.optionsLead}>{c.lead}</p>}
      {/* 표 하나: 머리 칸에 [제품명 + 작은 단면 사진 + 한 줄 요약], 아래로 항목별 비교 */}
      <div className={s.compareScroll}>
        <table className={s.compareTable}>
          <caption className="sr-only">{c.ours.label}와 {c.others.label} 항목별 비교</caption>
          <colgroup>
            <col className={s.compareItemCol} />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={s.compareCorner}>비교 항목</th>
              {heads.map((h) => (
                <th key={h.label} scope="col" className={cx(s.compareHead, h.ours && s.compareOurs)}>
                  <span className={s.compareLabel}>{h.label}</span>
                  <Media className={s.compareImg} src={h.img} alt={`${h.label} 슬랫 단면과 셔터 — ${h.caption}`} label="IMAGE — SLAT" />
                  <span className={s.compareCaption}>{h.caption}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.rows.map((r) => (
              <tr key={r.item}>
                <th scope="row">{r.item}</th>
                <td className={s.compareOurs}>{r.ours}</td>
                <td>{r.others}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * 패널(슬랫) 종류 — 두 가지 배치
 *  ① 사진 1장 + 비교 카드: [패널 사진 | 두께·피치 카드] (오버헤드도어)
 *  ② 카드마다 단면 그림: 그림 카드를 가로로 나열 (알루미늄 슬랫, PANEL_CARD_IMAGES)
 */
function PanelBlock({ product: p }: { product: ProductDetail }) {
  const panels = p.panels!;
  const head = p.panelsHead ?? { en: 'PANEL', title: '패널 종류', sizeLabel: '전체 두께' };
  const cardImgs = PANEL_CARD_IMAGES[p.slug];
  const dl = (x: (typeof panels)[number]) => (
    <dl className={s.panelDl}>
      <div><dt>{head.sizeLabel}</dt><dd>{x.thickness}</dd></div>
      <div><dt>피치</dt><dd>{x.pitch}</dd></div>
    </dl>
  );
  return (
    <section id="sec-panel" data-nav="패널" className={cx('container', s.block)} aria-labelledby="panel-title">
      <BlockHead en={head.en} title={head.title} id="panel-title" />
      {cardImgs ? (
        <ul className={cx(s.panelImgCards, panels.length === 1 && s.panelImgSingle)}>
          {panels.map((x, i) => (
            <li key={x.nameEn + x.thickness} className={s.panelImgCard}>
              <Media className={s.panelCardImg} src={cardImgs[i]} alt={`${x.name} 단면도 — ${x.thickness}, 피치 ${x.pitch}`} label={`IMAGE — ${x.nameEn}`} />
              <div className={s.panelImgText}>
                <p className={s.panelEn}>{x.nameEn}</p>
                <h4 className={s.panelName}>{x.name}</h4>
                {dl(x)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className={s.panelWrap}>
          <Media className={s.panelImg} src={PANEL_IMAGES[p.slug]} alt={`${p.name} ${head.title} 단면 — ${panels.map((x) => x.nameEn).join(', ')}`} label={`IMAGE — ${head.en}`} />
          <ul className={s.panelCards}>
            {panels.map((x) => (
              <li key={x.nameEn + x.thickness} className={s.panelCard}>
                <p className={s.panelEn}>{x.nameEn}</p>
                <h4 className={s.panelName}>{x.name}</h4>
                {dl(x)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/**
 * 슬랫 종류 — 계열(이중압출 / 단열)마다 [사진 + 두께별 비교표] 2열.
 * 표는 두께가 열(가로)로 나란한 비교형: 첫 열이 항목 머리(th scope=row), 첫 행이 두께(th scope=col)
 */
function SlatGroupsBlock({ product: p }: { product: ProductDetail }) {
  return (
    <section id="sec-slat" data-nav="슬랫" className={cx('container', s.block)} aria-labelledby="slat-title">
      <BlockHead en="SLAT" title="슬랫 종류" id="slat-title" />
      <SlatGroupList product={p} />
    </section>
  );
}

/**
 * 제품 사양 + 슬랫 — 왼쪽 열에 [사양표 → 슬랫 두께표]를 같은 폭으로 쌓고, 오른쪽에 슬랫 사진을 왼쪽 열 높이만큼 늘림.
 * 표 두 개의 시작선·끝선이 맞고, 사진이 표 전체 높이를 채워 양쪽 끝선이 같아짐
 */
function SpecSlatBlock({ product: p }: { product: ProductDetail }) {
  const imgs = SLAT_GROUP_IMAGES[p.slug] ?? [];
  const groups = p.slatGroups!;
  return (
    <section id="sec-spec" data-nav="사양" className={cx('container', s.block)} aria-labelledby="spec-title">
      <BlockHead en="SPECIFICATION" title="제품 사양 · 슬랫" id="spec-title" />
      <div className={s.specSlat}>
        <div className={s.specSlatTables}>
          <SpecTable product={p} />
          {groups.map((g) => (
            <div key={g.nameEn} className={s.specSlatGroup}>
              <h4 className={s.specSlatHead}>
                {g.name} <span>{g.nameEn}</span>
              </h4>
              <p className={s.slatGroupBody}>{g.body}</p>
              <SlatTable group={g} />
            </div>
          ))}
          {p.performance && <PerformanceTable product={p} />}
        </div>
        <div className={s.specSlatImgs}>
          {groups.map((g, i) => (
            <Media key={g.nameEn} className={s.specSlatImg} src={imgs[i]} alt={`${g.name} 두께별 견본 ${g.rows.length}종`} label={`IMAGE — ${g.nameEn}`} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** 슬랫별 시험성적 — 내풍압·열관류율·기밀성 (슬랫이 행). 해당 없는 칸은 '—' */
function PerformanceTable({ product: p }: { product: ProductDetail }) {
  const rows = p.performance!;
  const cols = [
    { key: 'wind', label: '내풍압' },
    { key: 'uValue', label: '열관류율' },
    { key: 'airtight', label: '기밀성' },
  ] as const;
  const shown = cols.filter((c) => rows.some((r) => r[c.key]));
  return (
    <div className={s.specSlatGroup}>
      <h4 className={s.specSlatHead}>
        슬랫별 시험성적 <span>PERFORMANCE</span>
      </h4>
      <table className={cx(s.slatTable, s.perfTable)}>
        <caption className="sr-only">{p.name} 슬랫별 {shown.map((c) => c.label).join('·')} 시험 결과</caption>
        <thead>
          <tr>
            <th scope="col">슬랫</th>
            {shown.map((c) => <th key={c.key} scope="col">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.slat}>
              <th scope="row">{r.slat}</th>
              {shown.map((c) => <td key={c.key}>{r[c.key] ?? '—'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 슬랫 두께별 비교표 (두께가 열로 나란함) */
function SlatTable({ group: g }: { group: NonNullable<ProductDetail['slatGroups']>[number] }) {
  return (
    <table className={s.slatTable}>
      <caption className="sr-only">{g.name} 두께별 전체두께·피치</caption>
      <thead>
        <tr>
          <th scope="col">두께</th>
          {g.rows.map((r) => <th key={r.thickness} scope="col">{r.thickness}</th>)}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">전체두께</th>
          {g.rows.map((r) => <td key={r.thickness}>{r.total}</td>)}
        </tr>
        <tr>
          <th scope="row">피치</th>
          {g.rows.map((r) => <td key={r.thickness}>{r.pitch}</td>)}
        </tr>
      </tbody>
    </table>
  );
}

/** 슬랫 계열 목록 — stacked: 옆 칸(제품 사양 옆)에 들어갈 때 계열이 하나여도 [사진 / 이름 / 표] 세로로 */
function SlatGroupList({ product: p, stacked = false }: { product: ProductDetail; stacked?: boolean }) {
  const imgs = SLAT_GROUP_IMAGES[p.slug] ?? [];
  const single = p.slatGroups!.length === 1;
  return (
    // 계열이 하나면 [사진 | 이름·표] 가로 배치 (stacked면 세로)
    <div className={cx(s.slatGroups, single && (stacked ? s.slatGroupsStacked : s.slatGroupsSingle))}>
      {p.slatGroups!.map((g, i) => (
        <figure key={g.nameEn} className={s.slatGroup}>
          <Media className={s.slatGroupImg} src={imgs[i]} alt={`${g.name} 두께별 견본 ${g.rows.length}종`} label={`IMAGE — ${g.nameEn}`} />
          <figcaption className={s.slatGroupHead}>
            <p className={s.panelEn}>{g.nameEn}</p>
            <h4 className={s.panelName}>{g.name}</h4>
            <p className={s.slatGroupBody}>{g.body}</p>
          </figcaption>
          <SlatTable group={g} />
        </figure>
      ))}
    </div>
  );
}

/** 개폐 방식 — 타입별 그림 카드 3장 (헤드룸 조건을 배지로 강조) */
function OpenTypesBlock({ product: p }: { product: ProductDetail }) {
  const imgs = OPEN_TYPE_IMAGES[p.slug] ?? [];
  return (
    <section id="sec-opentype" data-nav="개폐방식" className={cx('container', s.block)} aria-labelledby="opentype-title">
      <BlockHead en="DOOR OPEN TYPE" title="개폐 방식" id="opentype-title" />
      <p className={s.openLead}>천장까지 남는 공간(헤드룸)에 맞춰 도어가 열리는 방식을 고릅니다.</p>
      <ol className={s.openTypes}>
        {p.openTypes!.map((x, i) => (
          <li key={x.nameEn} className={s.component}>
            <Media className={s.componentImg} src={imgs[i]} alt={`${p.name} ${x.name} 개폐 방식 — ${x.headroom}`} label={`IMAGE — ${x.nameEn}`} />
            <div className={s.componentText}>
              <p className={s.componentEn}>{pad(i + 1)} · {x.nameEn}</p>
              <h4 className={s.componentName}>{x.name}</h4>
              <p className={s.headroom}>{x.headroom}</p>
              <p className={s.componentBody}>{x.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const sensorSvg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const SENSOR_ICONS: Record<string, ReactNode> = {
  'PUSH BUTTON': sensorSvg(<><rect x="5" y="3" width="14" height="18" rx="2" /><circle cx="12" cy="9" r="2.5" /><circle cx="12" cy="16" r="2.5" /></>),
  'PHOTO SENSOR': sensorSvg(<><path d="M3 12h3M18 12h3" /><circle cx="12" cy="12" r="3" /><path d="M7 12h1.5M15.5 12H17" strokeDasharray="1 2" /><path d="M12 5v2M12 17v2" /></>),
  'INFRARED SENSOR': sensorSvg(<><rect x="9" y="3" width="6" height="4" rx="1" /><path d="M12 7 5 20M12 7l7 13M7 20h10" /></>),
  'LOOP SENSOR': sensorSvg(<><rect x="4" y="13" width="16" height="7" rx="1.5" /><path d="M8 13V9a4 4 0 0 1 8 0v4" /><path d="M7.5 16.5h9" strokeDasharray="1.5 2" /></>),
  'REMOTE CONTROL': sensorSvg(<><rect x="8" y="7" width="8" height="14" rx="2" /><circle cx="12" cy="12" r="1.5" /><path d="M12 16v1" /><path d="M9 4.5a4.5 4.5 0 0 1 6 0M7 2.5a7.5 7.5 0 0 1 10 0" /></>),
  DEFAULT: sensorSvg(<circle cx="12" cy="12" r="8" />),
};

function SpecTable({ product: p }: { product: ProductDetail }) {
  return (
    <table className={s.spec}>
      <caption className="sr-only">{p.name} 사양표</caption>
      <tbody>
        {p.specs.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.label}</th>
            <td>{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function BlockHead({ en, title, id }: { en: string; title: string; id?: string }) {
  return (
    <div className={s.blockHead}>
      <p className="dh-eyebrow">{en}</p>
      <h3 id={id} className={s.blockTitle}>{title}</h3>
    </div>
  );
}

