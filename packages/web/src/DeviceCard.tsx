import { platformLabel, PublicDevice } from '@nebula/client';

interface DeviceCardProps {
  readonly device: PublicDevice;
  readonly isMine: boolean;
  /** 이미 다른 기기를 점유 중 — 새 점유 시 기존 occupantId가 덮여 기기가 잠기므로 차단 */
  readonly hasOtherOccupation: boolean;
  /** 이 기기에 대한 요청 진행 중 — 연속 클릭 차단 */
  readonly isBusy: boolean;
  /** 다른 기기 요청이 진행 중 — 동시 요청 차단 */
  readonly isLocked: boolean;
  readonly onOccupy: (deviceId: string) => void;
  readonly onRelease: () => void;
}

const READY_TAG = 'controller-ready';

/** 사용자에게 보이는 기기 상태 — 준비 여부와 사용 여부는 서로 독립이라 따로 계산 */
export type DeviceAvailability = 'mine' | 'offline' | 'in_use' | 'preparing' | 'available';

export function deviceAvailability(device: PublicDevice, isMine: boolean): DeviceAvailability {
  if (isMine) return 'mine';
  if (device.status !== 'online') return 'offline';
  if (device.isOccupied) return 'in_use';
  if (!device.tags.includes(READY_TAG)) return 'preparing';
  return 'available';
}

const AVAILABILITY_LABEL: Record<DeviceAvailability, string> = {
  mine: '내가 사용 중',
  offline: '오프라인',
  in_use: '다른 사용자가 사용 중',
  preparing: '준비 중 (러너 기동 대기)',
  available: '사용 가능',
};

/** 상태 도트 색 — 사용 가능 초록, 준비 중·사용 중 노랑, 오프라인 회색 */
const AVAILABILITY_DOT: Record<DeviceAvailability, string> = {
  mine: 'green',
  offline: 'gray',
  in_use: 'amber',
  preparing: 'amber',
  available: 'green',
};

function cardClassName(isMine: boolean): string {
  if (isMine) return 'device-card active';
  return 'device-card';
}

/** 버튼을 못 누르는 이유 — 비활성 버튼만 두면 왜 막혔는지 알 수 없다 */
function blockedReason(
  availability: DeviceAvailability,
  hasOtherOccupation: boolean,
): string | null {
  if (availability === 'offline') return '기기가 오프라인입니다';
  if (availability === 'in_use') return '다른 사용자가 사용 중입니다';
  if (availability === 'preparing') return '컨트롤러 준비 중입니다 — 잠시 후 다시 시도하세요';
  if (hasOtherOccupation) return '사용 중인 다른 기기를 먼저 종료하세요';
  return null;
}

function occupyLabel(isBusy: boolean): string {
  if (isBusy) return '시작하는 중…';
  return '사용 시작';
}

function releaseLabel(isBusy: boolean): string {
  if (isBusy) return '종료하는 중…';
  return '사용 종료';
}

export function DeviceCard({
  device,
  isMine,
  hasOtherOccupation,
  isBusy,
  isLocked,
  onOccupy,
  onRelease,
}: DeviceCardProps) {
  const availability = deviceAvailability(device, isMine);
  const reason = blockedReason(availability, hasOtherOccupation);
  const canOccupy = reason === null && !isBusy && !isLocked;

  return (
    <div className={cardClassName(isMine)}>
      <div className="name-row">
        <span className={`dot ${AVAILABILITY_DOT[availability]}`} />
        <span className="name">{device.name}</span>
      </div>
      <div className="meta">
        {platformLabel(device.platform)} {device.osVersion}
      </div>
      <div className="badges">
        <span className={`badge status-${availability}`}>{AVAILABILITY_LABEL[availability]}</span>
        {device.tags
          .filter((tag) => tag !== READY_TAG)
          .map((tag) => (
            <span key={tag} className="badge">
              {tag}
            </span>
          ))}
      </div>
      {!isMine && (
        <>
          <button
            className="btn primary"
            disabled={!canOccupy}
            onClick={() => onOccupy(device.id)}
          >
            {occupyLabel(isBusy)}
          </button>
          {reason && <p className="field-hint">{reason}</p>}
        </>
      )}
      {isMine && (
        <button className="btn danger" disabled={isBusy} onClick={onRelease}>
          {releaseLabel(isBusy)}
        </button>
      )}
    </div>
  );
}
