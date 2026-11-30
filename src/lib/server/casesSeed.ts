import 'server-only';

/**
 * 시공사례 기존 데이터 — 리뉴얼 퍼블 때 쓰던 시공사례 27건(카테고리·현장명·사진)을 DB에 한 번 넣는다 (2026-11-30).
 * 위에서부터 화면 순서. 사진 파일은 public/images에 있는 것을 업로드 폴더로 복사해 관리자 화면에서 일반 사례처럼 수정·삭제·정렬할 수 있다.
 * (public/images의 원본은 제품 소개 갤러리도 쓰므로 지우지 않음)
 */
export const CASES_SEED: { category: string; title: string; images: string[] }[] = [
  { category: 'screen', title: '인천남동물류센터 하역장 스크린방화셔터', images: ['case-screen-incheon-namdong.png'] },
  { category: 'steel', title: '자동차 부품공장 철재방화셔터', images: ['case-steel-factory.png'] },
  { category: 'steel', title: '아산시 배방읍 세교리 근린생활 지하주차장', images: ['case-steel-asan-baebang.jpg'] },
  { category: 'steel', title: '대구 골프연습장 철재방화셔터(인정제품)', images: ['case-steel-daegu-golf.jpg'] },
  { category: 'smoke', title: '푸드코트 제연스크린 시공', images: ['case-smoke-food-court.png'] },
  { category: 'screen', title: '안산성곡물류센터 하역장 스크린방화셔터', images: ['case-screen-ansan-seonggok.png'] },
  { category: 'wind', title: '수소충전소 내풍압셔터 설치(방폭형)', images: ['case-wind-h2-station.png'] },
  { category: 'security', title: '타공셔터', images: ['case-security-perforated.png'] },
  { category: 'screen', title: '스크린방화셔터 무선제어기 시공', images: ['case-screen-wireless-controller.png'] },
  { category: 'wired', title: '망입유리 설치현장', images: ['case-wired-install-site.png'] },
  { category: 'steel', title: 'OO식품 물류창고 철제방화셔터', images: ['case-steel-food-warehouse.png'] },
  { category: 'smoke', title: '생명 본사 연화장 제연스크린 시공', images: ['case-smoke-life-hq.png'] },
  { category: 'wind', title: '인천 금곡동 푸드존 단열내풍압셔터', images: ['case-wind-geumgok-foodzone.png'] },
  { category: 'steel', title: '아파트 지하주차장 철제방화셔터', images: ['case-steel-apt-parking.png'] },
  { category: 'screen', title: '인천대학교 해양클러스터관', images: ['case-screen-incheon-univ.png'] },
  { category: 'screen', title: '구미 사곡초등학교 철재→스크린 교체공사', images: ['case-screen-gumi-sagok-es.png'] },
  { category: 'screen', title: '공주대학교 사범대학 스크린방화셔터 시공', images: ['case-screen-gongju-univ.png'] },
  { category: 'screen', title: '광주공고 스크린방화셔터(인정제품)', images: ['case-screen-gwangju-tech-hs.png'] },
  { category: 'screen', title: '염작초등학교 스크린방화셔터 보수공사', images: ['case-screen-yeomjak-es.png'] },
  { category: 'smoke', title: '기업직원식당 제연스크린 시공', images: ['case-smoke-employee-cafeteria.png'] },
  { category: 'wired', title: '수피아연회장 망입유리 시공', images: ['case-wired-supia-hall.png'] },
  { category: 'wired', title: 'OO대학교 망입유리 시공', images: ['case-wired-university.png'] },
  { category: 'wind', title: '취수장 내풍압셔터', images: ['case-wind-water-intake.png'] },
  { category: 'wind', title: '알루미늄 고속셔터', images: ['case-wind-aluminum-highspeed.png'] },
  { category: 'wind', title: 'OO차고지 내풍압셔터', images: ['case-wind-garage.png'] },
  { category: 'security', title: '웨이브셔터', images: ['case-security-wave.png'] },
  { category: 'security', title: '파이프셔터', images: ['case-security-pipe.png'] },
];
