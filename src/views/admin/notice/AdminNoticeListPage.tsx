'use client';

import { useTransition } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import { AdminPagination, AdminShell, DataTable, ListToolbar, Panel, SearchBox, StatusTabs, type DataColumn, useAdminPageSize, Toast } from '@/components/admin';
import { Button, Icon } from '@/components/ui';
import { StatusChip } from '@/components/page';
import { ADMIN_NOTICE_PATH, formatNoticeDate, type NoticeListItem } from '@/lib/notice/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import s from './AdminNotice.module.css';

const squash = (t: string) => t.replace(/\s+/g, '').toLowerCase();

/**
 * 관리자 공지 목록 — /admin/notice (?show=shown|hidden &q=검색어 &page=번호)
 * 고객 목록(/notice)과 같은 칸(번호·제목·조회) + 숨김 여부·등록일. 순서도 같음(공지 먼저, 등록일 최신순)
 */
export function AdminNoticeListPage({ rows, user }: { rows: NoticeListItem[]; user: string }) {
  const PAGE_SIZE = useAdminPageSize();
  const [, start] = useTransition();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const show = params.get('show') === 'shown' || params.get('show') === 'hidden' ? params.get('show')! : '';
  const q = (params.get('q') ?? '').trim();
  const deleted = params.get('deleted');

  const list = rows.filter((r) => (!show || r.hidden === (show === 'hidden')) && (!q || squash(r.title).includes(squash(q))));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hiddenCount = rows.filter((r) => r.hidden).length;

  const go = (next: { show?: string; q?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const ns = next.show ?? show;
    const nq = next.q ?? q;
    if (ns) sp.set('show', ns);
    if (nq) sp.set('q', nq);
    if (next.page && next.page > 1) sp.set('page', String(next.page));
    const qs = sp.toString();
    navigate(`${ADMIN_NOTICE_PATH}${qs ? `?${qs}` : ''}`);
  };

  const columns: DataColumn<NoticeListItem>[] = [
    {
      key: 'no',
      header: '번호',
      width: 104,
      align: 'center',
      render: (r) => (r.pinned ? <StatusChip solid>공지</StatusChip> : r.id),
      mobileRender: (r) => (r.pinned ? <StatusChip solid>공지</StatusChip> : null),
    },
    {
      key: 'title',
      header: '제목',
      mobile: 'title',
      render: (r) => (
        <span className={s.titleCell}>
          {/* 제목은 실제 링크 — 줄 클릭은 마우스 편의, 키보드는 Tab으로 링크에 닿음 */}
          <Link to={`${ADMIN_NOTICE_PATH}/${r.id}`} className={s.titleLink}>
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
    { key: 'views', header: '조회', mobileLabel: true, width: 90, align: 'center', render: (r) => r.views.toLocaleString() },
    {
      key: 'hidden',
      header: '노출',
      mobile: 'end',
      width: 90,
      align: 'center',
      render: (r) => (r.hidden ? <span className={s.hiddenTag}>숨김</span> : <span className={s.muted}>노출</span>),
      mobileRender: (r) => (r.hidden ? <span className={s.hiddenTag}>숨김</span> : null),
    },
    { key: 'date', header: '등록일', width: 120, align: 'center', render: (r) => formatNoticeDate(r.createdAt) },
  ];

  return (
    <AdminShell menu={ADMIN_MENU} current="notice" user={user} onLogout={() => start(() => logout())} title="공지사항" crumb={['게시판 관리', '공지사항']}>
      {deleted && (
        <Toast tone="success" onClose={() => go({})}>
          {deleted}번 공지를 삭제했습니다.
        </Toast>
      )}

      {/* 노출 탭(건수) + 검색 + 등록. key: 주소가 바뀌면(뒤로가기 등) 검색칸 기본값을 다시 맞춤 */}
      <ListToolbar
        end={
          <>
            <SearchBox key={q} defaultValue={q} placeholder="제목" onSearch={(nq) => go({ q: nq })} />
            <Button variant="solid" size="sm" href={`${ADMIN_NOTICE_PATH}/new`}>
              <Icon name="plus" size={16} />
              등록
            </Button>
          </>
        }
      >
        <StatusTabs
          label="공지사항 노출별 보기"
          value={show}
          onChange={(v) => go({ show: v, page: 1 })}
          tabs={[
            { value: '', label: '전체', count: rows.length },
            { value: 'shown', label: '노출', count: rows.length - hiddenCount },
            { value: 'hidden', label: '숨김', count: hiddenCount },
          ]}
        />
      </ListToolbar>

      <Panel padding="none">
        <DataTable
          fill
          caption="공지사항 목록 — 번호, 제목, 조회수, 노출 여부, 등록일"
          columns={columns}
          rows={shown}
          rowKey={(r) => r.id}
          onRowClick={(r) => navigate(`${ADMIN_NOTICE_PATH}/${r.id}`)}
          empty={q || show ? '조건에 맞는 공지가 없습니다.' : '등록된 공지가 없습니다.'}
        />
      </Panel>

      <AdminPagination page={page} pages={pages} onGo={(n) => go({ page: n })} />
    </AdminShell>
  );
}
