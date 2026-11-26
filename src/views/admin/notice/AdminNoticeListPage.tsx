'use client';

import { useTransition } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import { AdminShell, Alert, DataTable, Field, FilterBar, PageHeader, Panel, Select, TextInput, type DataColumn } from '@/components/admin';
import { Button, Icon, Pagination } from '@/components/ui';
import { StatusChip } from '@/components/page';
import { ADMIN_NOTICE_PATH, formatNoticeDate, type NoticeListItem } from '@/lib/notice/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import s from './AdminNotice.module.css';

const PAGE_SIZE = 20;
const squash = (t: string) => t.replace(/\s+/g, '').toLowerCase();
const SHOW_OPTIONS = [
  { value: 'shown', label: '노출' },
  { value: 'hidden', label: '숨김' },
];

/**
 * 관리자 공지 목록 — /admin/notice (?show=shown|hidden &q=검색어 &page=번호)
 * 고객 목록(/notice)과 같은 칸(번호·제목·조회) + 숨김 여부·등록일. 순서도 같음(공지 먼저, 등록일 최신순)
 */
export function AdminNoticeListPage({ rows, user }: { rows: NoticeListItem[]; user: string }) {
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
  const pinnedCount = rows.filter((r) => r.pinned).length;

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
    { key: 'no', header: '번호', width: 80, align: 'center', render: (r) => (r.pinned ? <StatusChip solid>공지</StatusChip> : r.id) },
    {
      key: 'title',
      header: '제목',
      render: (r) => (
        <span className={s.titleCell}>
          {/* 제목은 실제 링크 — 줄 클릭은 마우스 편의, 키보드는 Tab으로 링크에 닿음 */}
          <Link to={`${ADMIN_NOTICE_PATH}/${r.id}`} className={s.titleLink}>{r.title}</Link>
          {r.files > 0 && (
            <span className={s.clip} aria-label={`첨부 ${r.files}개`}>
              <Icon name="clip" size={14} />
            </span>
          )}
        </span>
      ),
    },
    { key: 'views', header: '조회', width: 90, align: 'center', render: (r) => r.views.toLocaleString() },
    { key: 'hidden', header: '숨김', width: 90, align: 'center', render: (r) => (r.hidden ? <span className={s.hiddenTag}>숨김</span> : <span className={s.muted}>노출</span>) },
    { key: 'date', header: '등록일', width: 120, align: 'center', render: (r) => formatNoticeDate(r.createdAt) },
  ];

  return (
    <AdminShell menu={ADMIN_MENU} current="notice" user={user} onLogout={() => start(() => logout())}>
      <PageHeader
        breadcrumb={['게시판 관리', '공지사항']}
        title="공지사항"
        desc={`전체 ${rows.length.toLocaleString()}건 · 공지 ${pinnedCount} · 숨김 ${hiddenCount}`}
        actions={
          <Button variant="solid" size="sm" href={`${ADMIN_NOTICE_PATH}/new`}>
            <Icon name="plus" size={16} />
            등록
          </Button>
        }
      />

      {deleted && (
        <Alert tone="success" onClose={() => go({})}>
          {deleted}번 공지를 삭제했습니다.
        </Alert>
      )}

      {/* key: 주소가 바뀌면(뒤로가기 등) 입력칸 기본값을 다시 맞춤 */}
      <FilterBar key={`${show}|${q}`} onSubmit={(fd) => go({ show: String(fd.get('show') ?? ''), q: String(fd.get('q') ?? '').trim() })} onReset={() => go({ show: '', q: '' })}>
        <Field label="노출">
          <Select name="show" defaultValue={show} placeholder="전체" options={SHOW_OPTIONS} />
        </Field>
        <Field label="검색어">
          <TextInput name="q" defaultValue={q} placeholder="제목" maxLength={50} />
        </Field>
      </FilterBar>

      <Panel padding="none">
        <DataTable
          caption="공지사항 목록 — 번호, 제목, 조회수, 숨김 여부, 등록일"
          columns={columns}
          rows={shown}
          rowKey={(r) => r.id}
          onRowClick={(r) => navigate(`${ADMIN_NOTICE_PATH}/${r.id}`)}
          empty={q || show ? '조건에 맞는 공지가 없습니다.' : '등록된 공지가 없습니다.'}
        />
      </Panel>

      <Pagination page={page} pages={pages} onGo={(n) => go({ page: n })} />
    </AdminShell>
  );
}
