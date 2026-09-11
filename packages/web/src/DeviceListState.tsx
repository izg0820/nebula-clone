import { ConnectionState } from './status.types';

interface DeviceListStateProps {
  readonly connectionState: ConnectionState;
  /** 목록을 한 번이라도 받아봤는지 — 로딩과 "정말 0대"를 구분 */
  readonly hasLoadedOnce: boolean;
  /** 최근 갱신이 실패해 옛 목록을 보여주는 중 */
  readonly isStale: boolean;
  readonly deviceCount: number;
}

/**
 * 목록 영역의 상태 문구 — 미연결·불러오는 중·갱신 실패·빈 목록을 서로 다르게 표시
 * (실패를 "등록된 기기 없음"으로 보여주면 사용자가 Agent를 의심하게 된다)
 */
export function DeviceListState({
  connectionState,
  hasLoadedOnce,
  isStale,
  deviceCount,
}: DeviceListStateProps) {
  if (connectionState === 'idle') {
    return <p className="placeholder">아래 &lsquo;연결&rsquo; 버튼을 누르면 기기 목록이 표시됩니다</p>;
  }
  if (connectionState === 'error' && !hasLoadedOnce) {
    return <p className="list-state stale">목록을 불러오지 못했습니다 — 주소·토큰을 확인하세요</p>;
  }
  if (!hasLoadedOnce) {
    return <p className="list-state">기기 목록 불러오는 중…</p>;
  }
  if (isStale) {
    return (
      <p className="list-state stale">
        갱신 실패 — 아래는 마지막으로 받은 목록입니다 (최신이 아닐 수 있음)
      </p>
    );
  }
  if (deviceCount === 0) {
    return <p className="list-state">등록된 기기 없음 — Agent 연결 대기 중</p>;
  }
  return null;
}
