'use client';

import { useTransition } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import { AdminShell, Alert, DataTable, Field, FilterBar, PageHeader, Panel, Select, TextInput, type DataColumn } from '@/components/admin';
import { Pagination } from '@/components/ui';
import type { AdminInquiryRow } from '@/lib/inquiry/adminTypes';
import { INQUIRY_STATUS, INQUIRY_STATUS_LABEL, type InquiryStatus } from '@/lib/inquiry/rules';
import { InquiryStatusChip } from '@/views/quote/InquiryStatusChip';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { formatDate, type AdminBoard } from './boards';
import s from './AdminInquiry.module.css';

const PAGE_SIZE = 20;
const squash = (t: string) => t.replace(/[\s-]+/g, '').toLowerCase();

/**
 * 관리자 문의 목록 — /admin/quote · /admin/design (?status=상태 &q=검색어 &page=번호)
 * 목록은 서버(page.tsx)가 로그인 확인 후 DB에서 읽어 넘김. 필터·검색·페이지는 주소에서 계산
 */
export function AdminInquiryListPage({ board, rows, user }: { board: AdminBoard; rows: AdminInquiryRow[]; user: string }) {
  const [, start] = useTransition();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const status = (INQUIRY_STATUS as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as InquiryStatus) : '';
  const q = (params.get('q') ?? '').trim();
  const deleted = params.get('deleted');

  const list = rows.filter((r) => (!status || r.status === status) && (!q || [r.title, r.name, r.phone].some((t) => squash(t).includes(squash(q)))));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const counts = Object.fromEntries(INQUIRY_STATUS.map((st) => [st, rows.filter((r) => r.status === st).length])) as Record<InquiryStatus, number>;

  const go = (next: { status?: string; q?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const ns = next.status ?? status;
    const nq = next.q ?? q;
    if (ns) sp.set('status', ns);
    if (nq) sp.set('q', nq);
    if (next.page && next.page > 1) sp.set('page', String(next.page));
    const qs = sp.toString();
    navigate(`${board.path}${qs ? `?${qs}` : ''}`);
  };

  const columns: DataColumn<AdminInquiryRow>[] = [
    { key: 'no', header: '번호', width: 72, align: 'center', render: (r) => r.id },
    // 제목은 실제 링크 — 줄 클릭은 마우스 편의, 키보드는 Tab으로 링크에 닿음
    { key: 'title', header: '제목', render: (r) => <Link to={`${board.path}/${r.id}`} className={s.titleLink}>{r.title}</Link> },
    { key: 'name', header: '업체명/이름', width: 160, render: (r) => r.name },
    { key: 'phone', header: '연락처', width: 150, render: (r) => r.phone },
    { key: 'files', header: '첨부', width: 64, align: 'center', render: (r) => (r.files ? r.files : '—') },
    { key: 'status', header: '상태', width: 110, align: 'center', render: (r) => <InquiryStatusChip status={r.status} /> },
    { key: 'date', header: '등록일', width: 120, align: 'center', render: (r) => formatDate(r.createdAt) },
  ];

  return (
    <AdminShell menu={ADMIN_MENU} current={board.key} user={user} onLogout={() => start(() => logout())}>
      <PageHeader
        breadcrumb={['문의 관리', board.title]}
        title={board.title}
        desc={`전체 ${rows.length.toLocaleString()}건 · 접수 ${counts.received} · 확인중 ${counts.checking} · 답변완료 ${counts.answered}`}
      />

      {deleted && (
        <Alert tone="success" onClose={() => go({})}>
          {deleted}번 글을 삭제했습니다.
        </Alert>
      )}

      {/* key: 주소가 바뀌면(뒤로가기 등) 입력칸 기본값을 다시 맞춤 */}
      <FilterBar key={`${status}|${q}`} onSubmit={(fd) => go({ status: String(fd.get('status') ?? ''), q: String(fd.get('q') ?? '').trim() })} onReset={() => go({ status: '', q: '' })}>
        <Field label="상태">
          <Select name="status" defaultValue={status} placeholder="전체" options={INQUIRY_STATUS.map((st) => ({ value: st, label: INQUIRY_STATUS_LABEL[st] }))} />
        </Field>
        <Field label="검색어">
          <TextInput name="q" defaultValue={q} placeholder="제목·업체명/이름·연락처" maxLength={50} />
        </Field>
      </FilterBar>

      <Panel padding="none">
        <DataTable
          caption={`${board.title} 목록 — 번호, 제목, 업체명/이름, 연락처, 첨부 수, 상태, 등록일`}
          columns={columns}
          rows={shown}
          rowKey={(r) => r.id}
          onRowClick={(r) => navigate(`${board.path}/${r.id}`)}
          empty={q || status ? '조건에 맞는 글이 없습니다.' : `등록된 ${board.title}가 없습니다.`}
        />
      </Panel>

      <Pagination page={page} pages={pages} onGo={(n) => go({ page: n })} />
    </AdminShell>
  );
}
