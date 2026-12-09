'use client';

import { useTransition } from 'react';
import { Link } from '@/lib/router';
import { AdminShell, Alert, Panel, StatCard } from '@/components/admin';
import { PlusIcon, Icon, cx, type IconName } from '@/components/ui';
import type { DashboardStats } from '@/lib/server/inquiryAdmin';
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
  stats,
  initialPassword = false,
}: {
  user: string;
  counts: Record<BoardKey, Record<InquiryStatus, number>>;
  stats: DashboardStats;
  initialPassword?: boolean;
}) {
  const [, start] = useTransition();
  return (
    <AdminShell menu={ADMIN_MENU} current="dashboard" user={user} onLogout={() => start(() => logout())} title="대시보드">
      {initialPassword && (
        <div className={s.notice}>
          <Alert tone="warning" title="처음 받은 비밀번호를 아직 바꾸지 않았습니다">
            <Link to="/admin/password/forgot">비밀번호 찾기</Link>에서 재설정 링크를 받아 새 비밀번호로 바꿔 주세요. 바꾼 뒤에는 서버 <code>.env</code>의{' '}
            <code>ADMIN_INITIAL_PASSWORD</code> 줄을 지워도 됩니다.
          </Alert>
        </div>
      )}
      {/* 요약 숫자 4칸 */}
      <div className={s.summary}>
        <StatCard
          label="최근 7일 새 문의"
          value={stats.week}
          unit="건"
          icon="inbox"
          delta={weekDelta(stats.week, stats.lastWeek)}
          tone={stats.week > stats.lastWeek ? 'good' : stats.week < stats.lastWeek ? 'bad' : 'neutral'}
        />
        <StatCard label="답변 대기" value={stats.open} unit="건" icon="alert" />
        <StatCard label="이번 달 문의" value={stats.month} unit="건" icon="chat" />
        <StatCard label="자료실 게시글" value={stats.library} unit="개" icon="folder" href="/admin/library" linkLabel={`자료실 게시글 ${stats.library}개 — 자료실 관리로 이동`} />
      </div>
      <div className={s.middle}>
        <div>
          <Panel padding="sm" title="문의 추이" desc="최근 12개월 · 월별 견적문의·설계문의 접수 건수">
            <TrendChart months={stats.months} />
          </Panel>
        </div>
        <div>
          <Panel padding="sm" title="바로가기">
            <ul className={s.quick}>
              {QUICK.map((q) => (
                <li key={q.href}>
                  <Link to={q.href} className={s.quickLink} title={q.desc} {...(q.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                    <span className={s.quickIcon} aria-hidden="true">
                      <Icon name={q.icon} size={18} />
                    </span>
                    <span className={s.quickText}>
                      <strong>{q.label}</strong>
                    </span>
                    <span className={s.quickGo} data-tip="더보기" aria-hidden="true">
                      <PlusIcon />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      <div className={s.boards}>
        {BOARD_KEYS.map((b) => {
          const board = ADMIN_BOARDS[b];
          return (
            // 칸(div)으로 감쌈 — Panel끼리 바로 붙으면 공용 CSS(.panel + .panel)의 위 여백이 생겨 가로 배치가 어긋남
            <div key={b}>
              <Panel
                padding="sm"
                title={board.title}
                actions={
                  <Link to={board.path} className={s.all}>
                    전체 목록
                  </Link>
                }
              >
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

const QUICK: { label: string; desc: string; href: string; icon: IconName; external?: boolean }[] = [
  { label: '자료 등록', desc: '시방서·법규·동영상 자료 올리기', href: '/admin/library/new', icon: 'upload' },
  { label: '공지 작성', desc: '사이트 공지사항 새 글', href: '/admin/notice/new', icon: 'megaphone' },
  { label: '시공사례 등록', desc: '현장 사진과 설명 올리기', href: '/admin/cases/new', icon: 'image' },
  { label: '사이트 보기', desc: '고객 화면을 새 창으로 열기', href: '/', icon: 'eye', external: true },
];

/** 지난 7일과 그 전 7일 비교 — 카드 아래 한 줄 */
function weekDelta(now: number, prev: number): string {
  const d = now - prev;
  return d === 0 ? '변동 없음' : `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}건`;
}

/**
 * 월별 묶음 막대 — 달마다 [견적(네이비) | 설계(주황)]를 나란히, 막대 위에 건수.
 * 문의가 하나도 없으면 축·눈금 없이 안내만 가운데에. 그래프 라이브러리 없이 CSS 높이로
 */
function TrendChart({ months }: { months: DashboardStats['months'] }) {
  const total = months.reduce((n, x) => n + x.quote + x.design, 0);
  if (total === 0) {
    return (
      <div className={s.chartEmpty}>
        <span className={s.chartEmptyIcon} aria-hidden="true">
          <Icon name="inbox" size={22} />
        </span>
        <p className={s.chartEmptyTitle}>아직 접수된 문의가 없어요</p>
        <p className={s.chartEmptyDesc}>견적·설계 문의가 들어오면 월별 건수가 여기에 막대로 보입니다.</p>
      </div>
    );
  }
  const max = Math.max(...months.map((x) => Math.max(x.quote, x.design)));
  const top = Math.max(4, Math.ceil(max / 4) * 4); // 눈금이 4칸으로 딱 나눠지게
  const sum = (k: 'quote' | 'design') => months.reduce((n, x) => n + x[k], 0);
  const bar = (n: number, cls: string) => (
    <span className={cx(s.bar, cls)} style={{ height: `${(n / top) * 100}%` }}>
      {n > 0 && <b>{n}</b>}
    </span>
  );
  return (
    <div className={s.chart}>
      <div className={s.legend}>
        <span>
          <i className={s.dotQuote} />
          견적문의 {sum('quote')}건
        </span>
        <span>
          <i className={s.dotDesign} />
          설계문의 {sum('design')}건
        </span>
      </div>
      <div className={s.plot} role="img" aria-label={`최근 12개월 문의 ${total}건 — ${months.map((x) => `${x.label} 견적 ${x.quote}건 설계 ${x.design}건`).join(', ')}`}>
        <div className={s.grid} aria-hidden="true">
          {[4, 3, 2, 1, 0].map((k) => (
            <span key={k}>
              <em>{(top / 4) * k}</em>
            </span>
          ))}
        </div>
        <ol className={s.bars} aria-hidden="true">
          {months.map((x) => (
            <li key={x.label} title={`${x.label} — 견적 ${x.quote}건 · 설계 ${x.design}건`}>
              <div className={s.pair}>
                {bar(x.quote, s.barQuote)}
                {bar(x.design, s.barDesign)}
              </div>
              <small>{Number(x.label.slice(5))}월</small>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
