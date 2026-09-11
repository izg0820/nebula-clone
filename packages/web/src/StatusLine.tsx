import { Notice } from './status.types';

interface StatusLineProps {
  /** 연결 상태 — 폴링이 갱신하는 중립 정보 */
  readonly connectionNotice: string;
  /** 사용자 작업 결과 — 폴링이 덮어쓰지 않고 남는다 */
  readonly actionNotice: Notice | null;
}

/**
 * 하단 상태 표시 — 연결 상태와 작업 알림을 분리해 표시
 * (한 칸을 공유하면 5초 폴링이 "점유 실패" 같은 안내를 지워버린다)
 */
export function StatusLine({ connectionNotice, actionNotice }: StatusLineProps) {
  return (
    <div className="status-line" role="status" aria-live="polite">
      {connectionNotice && <span className="notice info">{connectionNotice}</span>}
      {connectionNotice && actionNotice && <span className="sep">·</span>}
      {actionNotice && (
        <span className={`notice ${actionNotice.tone}`}>{actionNotice.message}</span>
      )}
    </div>
  );
}
