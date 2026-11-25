'use client';

import { useTransition } from 'react';
import { Link } from '@/lib/router';
import { AdminShell, PageHeader, Panel, StatCard } from '@/components/admin';
import { BOARD_KEYS, INQUIRY_STATUS_LABEL, type BoardKey, type InquiryStatus } from '@/lib/inquiry/rules';
import { logout } from './actions';
import { ADMIN_MENU } from './adminMenu';
import { ADMIN_BOARDS } from './inquiry/boards';
import s from './AdminDashboard.module.css';

/** 대시보드에 보여 줄 상태 — 처리할 일(아직 답변 안 한 글)만 */
const TODO: InquiryStatus[] = ['received', 'checking'];

/**
 * 대시보드 — 견적문의·설계문의의 '접수'·'확인중' 건수.
 * 카드를 누르면 그 상태로 거른 목록(/admin/quote?status=received)으로 이동
 */
export function AdminDashboardPage({ user, counts }: { user: string; counts: Record<BoardKey, Record<InquiryStatus, number>> }) {
  const [, start] = useTransition();
  return (
    <AdminShell menu={ADMIN_MENU} current="dashboard" user={user} onLogout={() => start(() => logout())}>
      <PageHeader title="대시보드" desc="답변이 필요한 문의 — 숫자를 누르면 해당 목록으로 이동합니다." />
      <div className={s.boards}>
        {BOARD_KEYS.map((b) => {
          const board = ADMIN_BOARDS[b];
          return (
            // 칸(div)으로 감쌈 — Panel끼리 바로 붙으면 공용 CSS(.panel + .panel)의 위 여백이 생겨 가로 배치가 어긋남
            <div key={b}>
            <Panel title={board.title} actions={<Link to={board.path} className={s.all}>전체 목록</Link>}>
              <div className={s.cards}>
                {TODO.map((st) => (
                  <StatCard
                    key={st}
                    label={INQUIRY_STATUS_LABEL[st]}
                    value={counts[b][st]}
                    unit="건"
                    icon={st === 'received' ? 'inbox' : 'eye'}
                    href={`${board.path}?status=${st}`}
                    linkLabel={`${board.title} ${INQUIRY_STATUS_LABEL[st]} ${counts[b][st]}건 목록 보기`}
                  />
                ))}
              </div>
            </Panel>
            </div>
          );
        })}
      </div>
    </AdminShell>
  );
}
