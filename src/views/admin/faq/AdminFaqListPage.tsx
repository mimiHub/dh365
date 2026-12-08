'use client';

import { useState, useTransition } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import { AdminPagination, AdminShell, DataTable, ListToolbar, Panel, StatusTabs, Switch, type DataColumn, useAdminPageSize, Toast } from '@/components/admin';
import { Button, Icon, cx } from '@/components/ui';
import { FAQ_CATEGORIES, faqCategoryLabel, isFaqCategory, type AdminFaqRow, type FaqCategory } from '@/data/faq';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { formatDate } from '../inquiry/boards';
import { setFaqHiddenAction } from './actions';
import s from './AdminFaq.module.css';

type Filter = 'all' | FaqCategory;

/** 한 페이지 줄 수 — FAQ는 제목 아래 답변 미리보기까지 있어 줄이 높으므로 10개 */

/**
 * FAQ 관리 목록 — /admin/faq (?tab=분류 &page=번호)
 * 탭 구성은 사용자 /faq와 같음. 제목을 누르면 수정 화면, 노출 스위치(켜면 보임·끄면 숨김)는 누르는 즉시 저장
 */
export function AdminFaqListPage({ rows, user }: { rows: AdminFaqRow[]; user: string }) {
  const PAGE_SIZE = useAdminPageSize();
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
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const setTab = (v: Filter) => navigate(v === 'all' ? '/admin/faq' : `/admin/faq?tab=${v}`, { replace: true });
  const goPage = (n: number) => {
    const sp = new URLSearchParams();
    if (filter !== 'all') sp.set('tab', filter);
    if (n > 1) sp.set('page', String(n));
    const qs = sp.toString();
    navigate(qs ? `/admin/faq?${qs}` : '/admin/faq');
  };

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
      mobile: 'title',
      render: (r) => (
        <div className={cx(s.cell, isHidden(r) && s.dim)}>
          <Link to={`/admin/faq/${r.id}`} className={s.titleLink}>
            {r.q}
          </Link>
          <p className={s.preview}>{r.a}</p>
        </div>
      ),
    },
    { key: 'date', header: '등록일', width: 120, align: 'center', render: (r) => formatDate(r.createdAt) },
    {
      key: 'hidden',
      header: '노출',
      mobile: 'end',
      width: 88,
      align: 'center',
      render: (r) => <Switch checked={!isHidden(r)} onChange={(on) => toggle(r, !on)} label={`「${r.q}」 화면 노출`} hideLabel disabled={busy.has(r.id)} />,
    },
  ];

  const clear = () => navigate(filter === 'all' ? '/admin/faq' : `/admin/faq?tab=${filter}`, { replace: true });

  return (
    <AdminShell menu={ADMIN_MENU} current="faq" user={user} onLogout={() => startLogout(() => logout())} title="FAQ 관리" crumb={['게시판 관리', 'FAQ']}>
      {saved && (
        <Toast tone="success" onClose={clear}>
          저장했습니다.
        </Toast>
      )}
      {deleted && (
        <Toast tone="success" onClose={clear}>
          삭제했습니다.
        </Toast>
      )}
      {error && (
        <Toast tone="danger" onClose={() => setError('')}>
          {error}
        </Toast>
      )}

      {/* 분류 탭(건수) + 등록 — 고객 /faq와 같은 분류 */}
      <ListToolbar
        end={
          <Button variant="solid" size="sm" href="/admin/faq/new">
            <Icon name="plus" size={16} />
            등록
          </Button>
        }
      >
        <StatusTabs
          label="FAQ 분류별 보기"
          value={filter === 'all' ? '' : filter}
          onChange={(v) => setTab(v ? (v as Filter) : 'all')}
          tabs={[{ value: '', label: '전체', count: rows.length }, ...FAQ_CATEGORIES.map((c) => ({ value: c.value, label: c.label, count: rows.filter((r) => r.category === c.value).length }))]}
        />
      </ListToolbar>

      <div>
        <Panel padding="none">
          <DataTable
            fill
            caption="FAQ 목록 — 분류, 제목과 내용, 등록일, 노출 여부"
            columns={columns}
            rows={shown}
            rowKey={(r) => r.id}
            empty={filter === 'all' ? '등록된 FAQ가 없습니다.' : '이 분류에 등록된 FAQ가 없습니다.'}
          />
        </Panel>
        <AdminPagination page={page} pages={pages} onGo={goPage} />
      </div>
    </AdminShell>
  );
}
