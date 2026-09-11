import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SettingsPanel, validateSettings } from './SettingsPanel';

const MIN_TOKEN = 24;
const VALID_TOKEN = 't'.repeat(MIN_TOKEN);

type Props = Parameters<typeof SettingsPanel>[0];

function renderPanel(overrides: Partial<Props> = {}) {
  const props: Props = {
    initialServerUrl: 'http://localhost:3000',
    initialToken: VALID_TOKEN,
    connectionState: 'idle',
    minTokenLength: MIN_TOKEN,
    onConnect: () => undefined,
    onDisconnect: () => undefined,
    ...overrides,
  };
  return render(<SettingsPanel {...props} />);
}

describe('validateSettings', () => {
  test('빈 주소·짧은 토큰은 각각의 필드 오류', () => {
    const errors = validateSettings('', 'short', MIN_TOKEN);
    expect(errors.serverUrl).toBe('서버 주소를 입력하세요');
    expect(errors.token).toContain('24자 이상');
  });

  test('http(s)가 아닌 주소는 오류', () => {
    expect(validateSettings('ws://localhost:3000', VALID_TOKEN, MIN_TOKEN).serverUrl).toBeTruthy();
    expect(validateSettings('localhost:3000', VALID_TOKEN, MIN_TOKEN).serverUrl).toBeTruthy();
  });

  test('정상 입력은 오류 없음', () => {
    expect(validateSettings('https://nebula.example.com', VALID_TOKEN, MIN_TOKEN)).toEqual({});
  });
});

describe('SettingsPanel', () => {
  afterEach(cleanup);

  test('label이 input과 연결됨 (스크린리더 입력 이름)', () => {
    renderPanel();
    expect(screen.getByLabelText('서버 주소')).toBeTruthy();
    expect(screen.getByLabelText('클라이언트 토큰')).toBeTruthy();
  });

  test('연결 중에는 버튼 비활성 + 진행 문구', () => {
    renderPanel({ connectionState: 'connecting' });
    const button = screen.getByRole('button', { name: '연결 중…' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  test('연결 실패 상태에서도 값을 고쳐 다시 시도할 수 있음', () => {
    renderPanel({ connectionState: 'error' });
    const input = screen.getByLabelText('서버 주소') as HTMLInputElement;
    expect(input.disabled).toBe(false);
    expect(screen.getByRole('button', { name: '연결' })).toBeTruthy();
  });

  test('연결됨 상태에서는 연결 해제와 세션 유지 안내', () => {
    const onDisconnect = vi.fn();
    renderPanel({ connectionState: 'connected', onDisconnect });
    expect(screen.getByRole('button', { name: '연결 해제' })).toBeTruthy();
    expect(screen.getByText(/사용 중인 기기는 그대로 유지/)).toBeTruthy();
  });
});
