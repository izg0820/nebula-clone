import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { DeviceCard, deviceAvailability } from './DeviceCard';
import { PublicDevice } from '@nebula/client';

// 생성 스키마 기준 전체 필드 — 서버 스펙과 어긋나면 여기서 컴파일 실패 (드리프트 검출)
const DEVICE: PublicDevice = {
  id: 'udid-1',
  name: 'iPhone 14 Pro Max',
  platform: 'ios',
  osVersion: '26.0',
  tags: ['controller-ready'],
  status: 'online',
  agentId: 'agent-1',
  occupiedAt: null,
  lastHeartbeatAt: '2026-09-08T00:00:00.000Z',
  lastActivityAt: null,
  isOccupied: false,
};

type CardProps = Parameters<typeof DeviceCard>[0];

function renderCard(overrides: Partial<CardProps> = {}) {
  const props: CardProps = {
    device: DEVICE,
    isMine: false,
    hasOtherOccupation: false,
    isBusy: false,
    isLocked: false,
    onOccupy: () => undefined,
    onRelease: () => undefined,
    ...overrides,
  };
  return render(<DeviceCard {...props} />);
}

function occupyButton(): HTMLButtonElement {
  return screen.getByRole('button', { name: /사용 시작|시작하는 중/ }) as HTMLButtonElement;
}

describe('deviceAvailability', () => {
  test('준비 여부와 사용 여부를 독립 상태로 구분', () => {
    expect(deviceAvailability(DEVICE, false)).toBe('available');
    expect(deviceAvailability({ ...DEVICE, tags: [] }, false)).toBe('preparing');
    expect(deviceAvailability({ ...DEVICE, isOccupied: true }, false)).toBe('in_use');
    expect(deviceAvailability({ ...DEVICE, status: 'offline' }, false)).toBe('offline');
    expect(deviceAvailability(DEVICE, true)).toBe('mine');
  });

  test('오프라인이 사용 중·준비 상태보다 우선 (조작 자체가 불가)', () => {
    const offlineOccupied: PublicDevice = { ...DEVICE, status: 'offline', isOccupied: true };
    expect(deviceAvailability(offlineOccupied, false)).toBe('offline');
  });
});

describe('DeviceCard', () => {
  // vitest는 globals 미사용 — RTL 자동 cleanup이 안 걸리므로 명시적으로
  afterEach(cleanup);

  test('가용 기기는 사용 시작 버튼 활성', () => {
    renderCard();
    expect(occupyButton().disabled).toBe(false);
  });

  test('다른 기기를 사용 중이면 버튼 비활성 + 이유 표시 (occupantId 덮어쓰기 방지)', () => {
    renderCard({ hasOtherOccupation: true });
    expect(occupyButton().disabled).toBe(true);
    expect(screen.getByText('사용 중인 다른 기기를 먼저 종료하세요')).toBeTruthy();
  });

  test('offline·사용 중 기기는 사용 시작 불가 + 각각 다른 이유', () => {
    renderCard({ device: { ...DEVICE, status: 'offline' } });
    expect(occupyButton().disabled).toBe(true);
    expect(screen.getByText('기기가 오프라인입니다')).toBeTruthy();
    cleanup();

    renderCard({ device: { ...DEVICE, isOccupied: true } });
    expect(screen.getByText('다른 사용자가 사용 중입니다')).toBeTruthy();
  });

  test('준비 중 기기는 사용 시작 불가 — 러너 대기 안내', () => {
    renderCard({ device: { ...DEVICE, tags: [] } });
    expect(occupyButton().disabled).toBe(true);
    expect(screen.getByText(/컨트롤러 준비 중/)).toBeTruthy();
  });

  test('요청 중에는 버튼이 잠기고 진행 문구 표시 (중복 요청 차단)', () => {
    renderCard({ isBusy: true });
    const button = occupyButton();
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe('시작하는 중…');
  });

  test('다른 기기 요청이 진행 중이면 이 카드도 잠김', () => {
    renderCard({ isLocked: true });
    expect(occupyButton().disabled).toBe(true);
  });

  test('내 기기는 사용 종료 버튼만 표시', () => {
    renderCard({ isMine: true });
    expect(screen.getByRole('button', { name: '사용 종료' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '사용 시작' })).toBeNull();
  });

  test('플랫폼 라벨 표시 — ios는 iOS, android는 Android', () => {
    renderCard();
    expect(screen.getByText(/iOS 26\.0/)).toBeTruthy();
    cleanup();
    renderCard({ device: { ...DEVICE, platform: 'android', osVersion: '17' } });
    expect(screen.getByText(/Android 17/)).toBeTruthy();
  });
});
