'use client';

import { useTransition } from 'react';
import { Link } from '@/lib/router';
import { AdminShell, Alert, PageHeader, Panel, StatCard } from '@/components/admin';
import { BOARD_KEYS, INQUIRY_STATUS_LABEL, type BoardKey, type InquiryStatus } from '@/lib/inquiry/rules';
import { logout } from './actions';
import { ADMIN_MENU } from './adminMenu';
import { ADMIN_BOARDS } from './inquiry/boards';
import s from './AdminDashboard.module.css';

/** 대시보드에 보여 줄 상태 — 처리할 일(아직 답변 안 한 글)만 */
const TODO: InquiryStatus[] = ['received', 'checking'];

/**
 * 대시보드 — 견적문의·설계문의의 '접수'·'확인중' 건수.
 * 카드를 누르면 그 상태로 거른 목록(/admin/quote?status=received)으로 이동.
 * 처음 비밀번호를 그대로 쓰고 있으면 맨 위에 변경 안내 (initialPassword)
 */
export function AdminDashboardPage({
  user,
  counts,
  initialPassword = false,
}: {
  user: string;
  counts: Record<BoardKey, Record<InquiryStatus, number>>;
  initialPassword?: boolean;
}) {
  const [, start] = useTransition();
  return (
    <AdminShell menu={ADMIN_MENU} current="dashboard" user={user} onLogout={() => start(() => logout())}>
      <PageHeader title="대시보드" desc="답변이 필요한 문의 — 숫자를 누르면 해당 목록으로 이동합니다." />
      {initialPassword && (
        <div className={s.notice}>
        <Alert tone="warning" title="처음 받은 비밀번호를 아직 바꾸지 않았습니다">
          <Link to="/admin/password/forgot">비밀번호 찾기</Link>에서 재설정 링크를 받아 새 비밀번호로 바꿔 주세요. 바꾼 뒤에는 서버 <code>.env</code>의{' '}
          <code>ADMIN_INITIAL_PASSWORD</code> 줄을 지워도 됩니다.
        </Alert>
        </div>
      )}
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
