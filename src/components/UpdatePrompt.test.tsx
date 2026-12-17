import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { UpdatePrompt } from './UpdatePrompt';

vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW: vi.fn() }));

type Options = Parameters<typeof useRegisterSW>[0];

function setup(needRefresh: boolean) {
  const updateServiceWorker = vi.fn(async () => {});
  vi.mocked(useRegisterSW).mockReturnValue({
    needRefresh: [needRefresh, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  });
  render(<UpdatePrompt />);
  const options = vi.mocked(useRegisterSW).mock.calls[0][0] as Options;
  const onRegisteredSW = options!.onRegisteredSW!;
  return { updateServiceWorker, onRegisteredSW };
}

function fakeRegistration(waiting: object | null) {
  return { waiting, update: vi.fn(async () => {}) } as unknown as ServiceWorkerRegistration;
}

function returnToForeground() {
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe('UpdatePrompt', () => {
  it('stays hidden when no new version is waiting (S4-1)', () => {
    setup(false);
    expect(screen.queryByText('有新版本')).toBeNull();
  });

  it('offers to update when a new version is waiting (S4-2)', () => {
    setup(true);
    expect(screen.getByRole('status')).toHaveTextContent('有新版本');
    expect(screen.getByRole('button', { name: '更新' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '稍後' })).toBeInTheDocument();
  });

  it('activates the new version and reloads on 更新 (S4-3)', async () => {
    const { updateServiceWorker } = setup(true);
    await userEvent.setup().click(screen.getByRole('button', { name: '更新' }));
    expect(updateServiceWorker).toHaveBeenCalledTimes(1);
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('hides on 稍後 and asks again when the app returns to the foreground (S4-4)', async () => {
    const { updateServiceWorker, onRegisteredSW } = setup(true);
    await userEvent.setup().click(screen.getByRole('button', { name: '稍後' }));
    expect(screen.queryByText('有新版本')).toBeNull();
    expect(updateServiceWorker).not.toHaveBeenCalled();

    act(() => onRegisteredSW('/sw.js', fakeRegistration({})));
    returnToForeground();
    expect(screen.getByText('有新版本')).toBeInTheDocument();
  });

  it('checks for a new version when the app returns to the foreground (S4-5)', () => {
    const { onRegisteredSW } = setup(false);
    const registration = fakeRegistration(null);
    act(() => onRegisteredSW('/sw.js', registration));
    returnToForeground();
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it('tolerates a missing registration (S4-6)', () => {
    const { onRegisteredSW } = setup(false);
    act(() => onRegisteredSW('/sw.js', undefined));
    expect(() => returnToForeground()).not.toThrow();
  });
});
