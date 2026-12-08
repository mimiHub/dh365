'use client';

import { useState, useTransition, type MouseEvent } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import {
  AdminPagination,
  AdminShell,
  DataTable,
  CategoryTabs,
  ListToolbar,
  Panel,
  SearchBox,
  Sortable,
  StatusTabs,
  Switch,
  type CategoryTab,
  type DataColumn,
  useAdminPageSize,
  Toast,
} from '@/components/admin';
import { Button, Icon, cx } from '@/components/ui';
import { formatNoticeDate } from '@/lib/notice/rules';
import { ADMIN_CASES_PATH, CASE_CATEGORIES, caseCategoryName, isCaseKey, type CaseItem, type CaseKey } from '@/lib/cases/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { reorderCasesAction, setCaseHiddenAction } from './actions';
import s from './AdminCases.module.css';

type Tab = 'all' | CaseKey;

const squash = (t: string) => t.replace(/\s+/g, '').toLowerCase();

/**
 * 관리자 시공사례 목록 — /admin/cases (?cat=분류 &show=shown|hidden &q=현장명 &page=번호)
 * 순서 = 고객 화면 순서(관리자가 정함). [순서 변경]을 누르면 지금 탭의 사례를 모두 펼쳐 끌어다 놓기·▲▼로 바꾸고 [순서 저장].
 * 노출 스위치는 누르는 즉시 저장
 */
export function AdminCasesListPage({ rows, user }: { rows: CaseItem[]; user: string }) {
  const PAGE_SIZE = useAdminPageSize();
  const [, startLogout] = useTransition();
  const [pending, startAction] = useTransition();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const catParam = params.get('cat');
  const cat: Tab = isCaseKey(catParam) ? catParam : 'all';
  const show = params.get('show') === 'shown' || params.get('show') === 'hidden' ? params.get('show')! : '';
  const q = (params.get('q') ?? '').trim();
  const saved = params.get('saved');
  const deleted = params.get('deleted');

  // 노출 스위치 — 누르자마자 화면에 반영하고, 실패하면 되돌림
  const [hiddenOverride, setHiddenOverride] = useState<Record<number, boolean>>({});
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  // 순서 변경 모드 — 편집 중인 순서 (null이면 일반 목록)
  const [ordering, setOrdering] = useState<CaseItem[] | null>(null);

  const isHidden = (r: CaseItem) => hiddenOverride[r.id] ?? r.hidden;
  const inCat = cat === 'all' ? rows : rows.filter((r) => r.category === cat);
  const list = inCat.filter((r) => (!show || isHidden(r) === (show === 'hidden')) && (!q || squash(r.title).includes(squash(q))));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hiddenCount = inCat.filter(isHidden).length;
  const catName = cat === 'all' ? '전체' : caseCategoryName(cat);
  const tabs: CategoryTab<Tab>[] = [
    { value: 'all', label: '전체', count: rows.length },
    ...CASE_CATEGORIES.map((c) => ({
      value: c.key,
      label: c.name,
      count: rows.filter((r) => r.category === c.key).length,
    })),
  ];

  const go = (next: { cat?: Tab; show?: string; q?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const nc = next.cat ?? cat;
    if (nc !== 'all') sp.set('cat', nc);
    const ns = next.show ?? show;
    const nq = next.q ?? q;
    if (ns) sp.set('show', ns);
    if (nq) sp.set('q', nq);
    if (next.page && next.page > 1) sp.set('page', String(next.page));
    const qs = sp.toString();
    navigate(qs ? `${ADMIN_CASES_PATH}?${qs}` : ADMIN_CASES_PATH);
  };

  const toggle = (r: CaseItem, visible: boolean) => {
    setHiddenOverride((m) => ({ ...m, [r.id]: !visible }));
    startAction(async () => {
      const res = await setCaseHiddenAction(r.id, !visible);
      if (res && !res.ok) {
        setHiddenOverride((m) => ({ ...m, [r.id]: visible }));
        setError(res.message);
      } else {
        setToast(`「${r.title}」 ${visible ? '고객 화면에 다시 보입니다.' : '고객 화면에서 숨겼습니다.'}`);
      }
    });
  };

  const saveOrder = () => {
    if (!ordering) return;
    startAction(async () => {
      const res = await reorderCasesAction(ordering.map((r) => r.id));
      if (res && !res.ok) return setError(res.message);
      setOrdering(null);
      setToast('순서를 저장했습니다. 고객 화면에 바로 반영됩니다.');
    });
  };

  const stop = (e: MouseEvent) => e.stopPropagation(); // 줄 클릭(수정 화면 이동)과 구분

  const columns: DataColumn<CaseItem>[] = [
    {
      key: 'thumb',
      header: '대표 사진',
      mobile: 'thumb',
      width: 112,
      align: 'center',
      render: (r) => (r.images[0] ? <img className={s.thumb} src={r.images[0].src} alt="" loading="lazy" /> : <span className={cx(s.thumb, s.noThumb)}>없음</span>),
    },
    {
      key: 'cat',
      header: '분류',
      width: 140,
      align: 'center',
      render: (r) => (
        <span className={s.catLabel} data-cat={r.category}>
          {caseCategoryName(r.category)}
        </span>
      ),
    },
    {
      key: 'title',
      header: '현장명',
      mobile: 'title',
      render: (r) => (
        <Link to={`${ADMIN_CASES_PATH}/${r.id}`} className={s.titleLink}>
          {r.title}
        </Link>
      ),
    },
    {
      key: 'photos',
      header: '사진',
      mobile: 'hide',
      width: 80,
      align: 'center',
      render: (r) => `${r.images.length}장`,
    },
    {
      key: 'show',
      header: '노출',
      mobile: 'end',
      width: 100,
      align: 'center',
      render: (r) => (
        <span onClick={stop} className={s.switchCell}>
          <Switch label={`「${r.title}」 화면 노출`} hideLabel checked={!isHidden(r)} onChange={(v) => toggle(r, v)} disabled={pending} />
        </span>
      ),
    },
    {
      key: 'date',
      header: '등록일',
      width: 120,
      align: 'center',
      render: (r) => formatNoticeDate(r.createdAt),
    },
  ];

  return (
    <AdminShell menu={ADMIN_MENU} current="cases" user={user} onLogout={() => startLogout(() => logout())} title="시공사례" crumb={['게시판 관리', '시공사례']}>
      {error && (
        <Toast tone="danger" onClose={() => setError('')}>
          {error}
        </Toast>
      )}
      {saved && (
        <Toast tone="success" onClose={() => go({})}>
          {saved === 'new' ? '시공사례를 등록했습니다.' : '시공사례를 수정했습니다.'}
        </Toast>
      )}
      {deleted && (
        <Toast tone="success" onClose={() => go({})}>
          시공사례를 삭제했습니다.
        </Toast>
      )}
      {toast && (
        <Toast key={toast} tone="success" onClose={() => setToast('')}>
          {toast}
        </Toast>
      )}

      {ordering ? (
        <Panel
          title={`순서 변경 — ${catName}`}
          desc="줄을 끌어다 놓거나 ▲ ▼ 버튼으로 순서를 바꾼 뒤 [순서 저장]을 누르세요. 위에 있을수록 고객 화면에서 앞에 보입니다. 분류 탭에서 바꾸면 그 분류 안의 순서만 바뀌고 다른 분류 사례의 자리는 그대로입니다."
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => setOrdering(null)} disabled={pending}>
                취소
              </Button>
              <Button variant="solid" size="sm" onClick={saveOrder} disabled={pending} aria-busy={pending}>
                {pending ? '저장 중…' : '순서 저장'}
              </Button>
            </>
          }
        >
          <Sortable
            label={`${catName} 시공사례 순서`}
            items={ordering}
            itemKey={(r) => r.id}
            onChange={setOrdering}
            itemName={(r) => r.title}
            disabled={pending}
            renderItem={(r, t) => (
              <div className={s.orderRow}>
                <span className={s.grip} aria-hidden="true">
                  ⋮⋮
                </span>
                <span className={s.orderNo}>{t.index + 1}</span>
                {r.images[0] ? <img className={s.thumb} src={r.images[0].src} alt="" draggable={false} /> : <span className={cx(s.thumb, s.noThumb)}>없음</span>}
                <span className={s.orderText}>
                  <span className={s.catLabel} data-cat={r.category}>
                    {caseCategoryName(r.category)}
                  </span>
                  <strong>{r.title}</strong>
                  {isHidden(r) && <span className={s.hiddenTag}>숨김</span>}
                </span>
                <span className={s.photoTools}>
                  <button type="button" className={s.iconBtn} onClick={() => t.move(-1)} disabled={pending || t.isFirst} aria-label={`「${r.title}」 위로`}>
                    <Icon name="left" size={16} className={s.up} />
                  </button>
                  <button type="button" className={s.iconBtn} onClick={() => t.move(1)} disabled={pending || t.isLast} aria-label={`「${r.title}」 아래로`}>
                    <Icon name="right" size={16} className={s.up} />
                  </button>
                </span>
              </div>
            )}
          />
        </Panel>
      ) : (
        <>
          {/* 노출 탭(건수) + 검색 + 순서 변경·등록 */}
          <ListToolbar
            end={
              <>
                <SearchBox key={`${cat}|${q}`} defaultValue={q} placeholder="현장명" onSearch={(nq) => go({ q: nq })} />
                <Button variant="secondary" size="sm" onClick={() => setOrdering(inCat)} disabled={inCat.length < 2}>
                  순서 변경
                </Button>
                <Button variant="solid" size="sm" href={`${ADMIN_CASES_PATH}/new${cat !== 'all' ? `?cat=${cat}` : ''}`}>
                  <Icon name="plus" size={16} />
                  등록
                </Button>
              </>
            }
          >
            <StatusTabs
              label={`${catName} 노출별 보기`}
              value={show}
              onChange={(v) => go({ show: v, page: 1 })}
              tabs={[
                { value: '', label: '전체', count: inCat.length },
                {
                  value: 'shown',
                  label: '노출',
                  count: inCat.length - hiddenCount,
                },
                { value: 'hidden', label: '숨김', count: hiddenCount },
              ]}
            />
          </ListToolbar>

          <CategoryTabs className={s.tabs} items={tabs} value={cat} onChange={(v) => go({ cat: v, show: '', q: '' })} label="시공사례 분류" idPrefix="admin-cases" />
          <div id="admin-cases-panel" role="tabpanel" aria-labelledby={`admin-cases-tab-${cat}`}>
            <Panel padding="none">
              <DataTable
                fill
                caption={`${catName} 시공사례 목록 — 대표 사진, 분류, 현장명, 사진 수, 노출 여부, 등록일 (고객 화면 순서)`}
                columns={columns}
                rows={shown}
                rowKey={(r) => r.id}
                onRowClick={(r) => navigate(`${ADMIN_CASES_PATH}/${r.id}`)}
                empty={q || show ? '조건에 맞는 시공사례가 없습니다.' : '등록된 시공사례가 없습니다.'}
              />
            </Panel>

            <AdminPagination page={page} pages={pages} onGo={(n) => go({ page: n })} />
          </div>
        </>
      )}
    </AdminShell>
  );
}
