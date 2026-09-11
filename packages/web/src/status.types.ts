/** 서버 연결 상태 — 시도(connecting)와 성공(connected)을 분리해 초록 표시 오탐을 막는다 */
export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

/** 알림 심각도 — 전부 빨강이면 실제 오류가 묻힌다 */
export type NoticeTone = 'info' | 'error';

export interface Notice {
  readonly message: string;
  readonly tone: NoticeTone;
}

/** 연결 상태 도트 클래스 — 성공 전에는 초록을 켜지 않는다 */
const CONNECTION_DOT_CLASS: Record<ConnectionState, string> = {
  idle: 'off',
  connecting: 'pending',
  connected: 'on',
  error: 'error',
};

const CONNECTION_LABEL: Record<ConnectionState, string> = {
  idle: '미연결',
  connecting: '연결 중',
  connected: '연결됨',
  error: '연결 실패',
};

export function connectionDotClass(state: ConnectionState): string {
  return CONNECTION_DOT_CLASS[state];
}

export function connectionLabel(state: ConnectionState): string {
  return CONNECTION_LABEL[state];
}
