'use client';

import { useTransition } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import { AdminPagination, AdminShell, DataTable, CategoryTabs, ListToolbar, Panel, SearchBox, StatusTabs, type CategoryTab, type DataColumn, useAdminPageSize, Toast } from '@/components/admin';
import { Button, Icon } from '@/components/ui';
import { formatNoticeDate } from '@/lib/notice/rules';
import { ADMIN_LIBRARY_PATH, LIBRARY_CATEGORIES, isLibraryKey, libraryCategory, type LibraryKey, type LibraryListItem } from '@/lib/library/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import s from './AdminLibrary.module.css';

const squash = (t: string) => t.replace(/\s+/g, '').toLowerCase();

/**
 * 관리자 자료실 목록 — /admin/library (?cat=분류 &show=shown|hidden &q=검색어 &page=번호)
 * 탭 = 고객 자료실과 같은 분류 4개. 고객 목록과 같은 칸(번호·제목·등록일·조회) + 숨김 여부. 등록일 최신순
 */
export function AdminLibraryListPage({ rows, user }: { rows: LibraryListItem[]; user: string }) {
  const PAGE_SIZE = useAdminPageSize();
  const [, start] = useTransition();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const catParam = params.get('cat');
  const cat: LibraryKey = isLibraryKey(catParam) ? catParam : 'spec';
  const show = params.get('show') === 'shown' || params.get('show') === 'hidden' ? params.get('show')! : '';
  const q = (params.get('q') ?? '').trim();
  const deleted = params.get('deleted');

  const inCat = rows.filter((r) => r.category === cat);
  const list = inCat.filter((r) => (!show || r.hidden === (show === 'hidden')) && (!q || squash(r.title).includes(squash(q))));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hiddenCount = inCat.filter((r) => r.hidden).length;
  const tabs: CategoryTab<LibraryKey>[] = LIBRARY_CATEGORIES.map((c) => ({
    value: c.key,
    label: c.name,
    count: rows.filter((r) => r.category === c.key).length,
  }));

  const go = (next: { cat?: LibraryKey; show?: string; q?: string; page?: number }) => {
    const sp = new URLSearchParams();
    sp.set('cat', next.cat ?? cat);
    const ns = next.show ?? show;
    const nq = next.q ?? q;
    if (ns) sp.set('show', ns);
    if (nq) sp.set('q', nq);
    if (next.page && next.page > 1) sp.set('page', String(next.page));
    navigate(`${ADMIN_LIBRARY_PATH}?${sp}`);
  };

  const columns: DataColumn<LibraryListItem>[] = [
    {
      key: 'no',
      header: '번호',
      mobile: 'hide',
      width: 80,
      align: 'center',
      render: (r) => r.no,
    },
    {
      key: 'title',
      header: '제목',
      mobile: 'title',
      render: (r) => (
        <span className={s.titleCell}>
          {/* 제목은 실제 링크 — 줄 클릭은 마우스 편의, 키보드는 Tab으로 링크에 닿음 */}
          <Link to={`${ADMIN_LIBRARY_PATH}/${r.id}`} className={s.titleLink}>
            {r.title}
          </Link>
          {r.files > 0 && (
            <span className={s.clip} aria-label={`첨부 ${r.files}개`}>
              <Icon name="clip" size={14} />
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'views',
      header: '조회',
      mobileLabel: true,
      width: 90,
      align: 'center',
      render: (r) => r.views.toLocaleString(),
    },
    {
      key: 'hidden',
      header: '노출',
      mobile: 'end',
      width: 90,
      align: 'center',
      render: (r) => (r.hidden ? <span className={s.hiddenTag}>숨김</span> : <span className={s.muted}>노출</span>),
      mobileRender: (r) => (r.hidden ? <span className={s.hiddenTag}>숨김</span> : null),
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
    <AdminShell menu={ADMIN_MENU} current="library" user={user} onLogout={() => start(() => logout())} title="자료실" crumb={['게시판 관리', '자료실']}>
      {deleted && (
        <Toast tone="success" onClose={() => go({})}>
          {deleted}번 자료를 삭제했습니다.
        </Toast>
      )}

      {/* 노출 탭(건수) + 검색 + 등록. key: 주소가 바뀌면(뒤로가기·탭 이동) 검색칸 기본값을 다시 맞춤 */}
      <ListToolbar
        end={
          <>
            <SearchBox key={`${cat}|${q}`} defaultValue={q} placeholder="제목" onSearch={(nq) => go({ q: nq })} />
            <Button variant="solid" size="sm" href={`${ADMIN_LIBRARY_PATH}/new?cat=${cat}`}>
              <Icon name="plus" size={16} />
              등록
            </Button>
          </>
        }
      >
        <StatusTabs
          label={`${libraryCategory(cat).name} 노출별 보기`}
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

      <CategoryTabs className={s.tabs} items={tabs} value={cat} onChange={(v) => go({ cat: v, show: '', q: '' })} label="자료실 분류" idPrefix="admin-library" />
      <div id="admin-library-panel" role="tabpanel" aria-labelledby={`admin-library-tab-${cat}`}>
        <Panel padding="none">
          <DataTable
            fill
            caption={`${libraryCategory(cat).name} 목록 — 번호, 제목, 조회수, 노출 여부, 등록일`}
            columns={columns}
            rows={shown}
            rowKey={(r) => r.id}
            onRowClick={(r) => navigate(`${ADMIN_LIBRARY_PATH}/${r.id}`)}
            empty={q || show ? '조건에 맞는 자료가 없습니다.' : '이 분류에 등록된 자료가 없습니다.'}
          />
        </Panel>

        <AdminPagination page={page} pages={pages} onGo={(n) => go({ page: n })} />
      </div>
    </AdminShell>
  );
}
