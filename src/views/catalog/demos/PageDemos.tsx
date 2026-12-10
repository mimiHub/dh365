import { useState } from 'react';
import { useSearchParams } from '@/lib/router';
import { CategoryNav, ListHead, SearchBox, StatusPage } from '../../../components/page';
import { Button } from '../../../components/ui';
import { MAINTENANCE_PERIOD, type StatusKind } from '@/data/status';
import s from '../Catalog.module.css';

// 상태가 있는 데모 — entries/page.tsx에서 씀

export function CategoryNavDemo() {
  // 실제 페이지에선 주소(:category)로 현재 칸을 정함. 데모는 ?demo= 로 흉내
  const [params] = useSearchParams();
  const cur = params.get('demo') ?? 'all';
  const items = [
    { key: 'all', name: '전체', to: '/components?demo=all#category-nav', count: 27 },
    { key: 'steel', name: '철재방화셔터', to: '/components?demo=steel#category-nav', count: 5 },
    { key: 'screen', name: '스크린방화셔터', to: '/components?demo=screen#category-nav', count: 8 },
    { key: 'wind', name: '내풍압셔터', to: '/components?demo=wind#category-nav', count: 3 },
  ];
  return (
    <div className={s.navDemo}>
      <CategoryNav items={items} current={cur} label="데모 분류" id="demo-cats" />
      <p className={s.note}>아래: itemWidth="equal" (칸 폭 같게) — 좁은 화면에서 차이가 보입니다</p>
      <CategoryNav items={items.slice(1).map(({ key, name, to }) => ({ key, name, to }))} current={cur} label="데모 분류 2" id="demo-cats-2" itemWidth="equal" />
    </div>
  );
}

export function ListHeadDemo() {
  const [q, setQ] = useState('');
  return (
    <ListHead title="공지사항" total={q ? 1 : 8} q={q} page={1} pages={1}>
      <SearchBox key={q} id="demo-q" label="공지 제목 검색" placeholder="제목으로 검색" defaultValue={q} onSearch={setQ} />
    </ListHead>
  );
}

export function StatusPageDemo() {
  const [status, setStatus] = useState<StatusKind>('notFound');
  const tabs: { key: StatusKind; name: string }[] = [
    { key: 'notFound', name: '404 페이지 없음' },
    { key: 'error', name: '일시 장애' },
    { key: 'maintenance', name: '서비스 점검' },
  ];
  return (
    <div className={s.col}>
      <div className={s.row}>
        {tabs.map((t) => (
          <Button key={t.key} size="sm" variant={status === t.key ? 'solid' : 'secondary'} aria-pressed={status === t.key} onClick={() => setStatus(t.key)}>
            {t.name}
          </Button>
        ))}
      </div>
      <div className={s.statusDemo}>
        {/* key: 탭을 바꿀 때마다 등장 애니메이션을 다시 */}
        <StatusPage
          key={status}
          status={status}
          onRetry={() => undefined}
          detail={status === 'maintenance' ? <><strong>점검 일시</strong>{MAINTENANCE_PERIOD}</> : undefined}
        />
      </div>
      <div className={s.row}>
        <span className={s.note}>실제 페이지 보기</span>
        <Button size="sm" variant="secondary" href="/page-not-found" arrow>404 페이지</Button>
        <Button size="sm" variant="secondary" href="/error-preview" arrow>일시 장애 페이지</Button>
        <Button size="sm" variant="secondary" href="/maintenance" arrow>서비스 점검 페이지</Button>
      </div>
    </div>
  );
}
