'use client';

import { useState, useTransition } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import { AdminShell, Alert, DataTable, PageHeader, Panel, Switch, type DataColumn } from '@/components/admin';
import { Button, Tabs, cx, type TabItem } from '@/components/ui';
import { FAQ_CATEGORIES, faqCategoryLabel, isFaqCategory, type AdminFaqRow, type FaqCategory } from '@/data/faq';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { formatDate } from '../inquiry/boards';
import { setFaqHiddenAction } from './actions';
import s from './AdminFaq.module.css';

type Filter = 'all' | FaqCategory;
const TABS: TabItem<Filter>[] = [{ value: 'all', label: '전체' }, ...FAQ_CATEGORIES];

/**
 * FAQ 관리 목록 — /admin/faq (?tab=분류)
 * 탭 구성은 사용자 /faq와 같음. 제목을 누르면 수정 화면, 숨김 스위치는 누르는 즉시 저장
 */
export function AdminFaqListPage({ rows, user }: { rows: AdminFaqRow[]; user: string }) {
  const [, startLogout] = useTransition();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  // 숨김 상태 — 스위치를 누르면 화면에 먼저 반영하고, 저장이 실패하면 되돌림
  const [hidden, setHidden] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState<Set<number>>(() => new Set());
  const [error, setError] = useState('');

  const tabParam = params.get('tab');
  const filter: Filter = isFaqCategory(tabParam) ? tabParam : 'all';
  const saved = params.get('saved');
  const deleted = params.get('deleted');

  const isHidden = (r: AdminFaqRow) => hidden[r.id] ?? r.hidden;
  const list = filter === 'all' ? rows : rows.filter((r) => r.category === filter);
  const hiddenCount = rows.filter(isHidden).length;

  const setTab = (v: Filter) => navigate(v === 'all' ? '/admin/faq' : `/admin/faq?tab=${v}`, { replace: true });

  const toggle = async (r: AdminFaqRow, next: boolean) => {
    if (busy.has(r.id)) return;
    setError('');
    setHidden((h) => ({ ...h, [r.id]: next }));
    setBusy((b) => new Set(b).add(r.id));
    const res = await setFaqHiddenAction(r.id, next);
    setBusy((b) => {
      const n = new Set(b);
      n.delete(r.id);
      return n;
    });
    if (!res.ok) {
      setHidden((h) => ({ ...h, [r.id]: !next }));
      setError(res.message);
    }
  };

  const columns: DataColumn<AdminFaqRow>[] = [
    { key: 'cat', header: '분류', width: 120, align: 'center', render: (r) => faqCategoryLabel(r.category) },
    {
      key: 'title',
      header: '제목',
      render: (r) => (
        <div className={cx(s.cell, isHidden(r) && s.dim)}>
          <Link to={`/admin/faq/${r.id}`} className={s.titleLink}>{r.q}</Link>
          <p className={s.preview}>{r.a}</p>
        </div>
      ),
    },
    { key: 'date', header: '등록일', width: 120, align: 'center', render: (r) => formatDate(r.createdAt) },
    {
      key: 'hidden',
      header: '숨김',
      width: 88,
      align: 'center',
      render: (r) => <Switch checked={isHidden(r)} onChange={(v) => toggle(r, v)} label={`「${r.q}」 숨김`} hideLabel disabled={busy.has(r.id)} />,
    },
  ];

  const clear = () => navigate(filter === 'all' ? '/admin/faq' : `/admin/faq?tab=${filter}`, { replace: true });

  return (
    <AdminShell menu={ADMIN_MENU} current="faq" user={user} onLogout={() => startLogout(() => logout())}>
      <PageHeader
        breadcrumb={['게시판 관리', 'FAQ']}
        title="FAQ 관리"
        desc={`전체 ${rows.length}건 · 공개 ${rows.length - hiddenCount} · 숨김 ${hiddenCount} — 숨긴 글은 사이트 FAQ에 보이지 않습니다.`}
        actions={
          <Button variant="solid" href="/admin/faq/new">
            등록
          </Button>
        }
      />

      {saved && (
        <Alert tone="success" onClose={clear}>
          저장했습니다.
        </Alert>
      )}
      {deleted && (
        <Alert tone="success" onClose={clear}>
          삭제했습니다.
        </Alert>
      )}
      {error && (
        <Alert tone="danger" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Tabs className={s.tabs} items={TABS} value={filter} onChange={setTab} label="FAQ 분류" idPrefix="admin-faq" />

      <div id="admin-faq-panel" role="tabpanel" aria-labelledby={`admin-faq-tab-${filter}`}>
        <Panel padding="none">
          <DataTable
            caption="FAQ 목록 — 분류, 제목과 내용, 등록일, 숨김 여부"
            columns={columns}
            rows={list}
            rowKey={(r) => r.id}
            empty={filter === 'all' ? '등록된 FAQ가 없습니다.' : '이 분류에 등록된 FAQ가 없습니다.'}
          />
        </Panel>
      </div>
    </AdminShell>
  );
}
