import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { ThemeProvider } from '@/theme/ThemeProvider';
import DeleteAccountScreen from '@/app/(app)/settings/delete-account';
import { DeletionBanner } from '../components/DeletionNotices';

const mockSignOut = jest.fn(() => Promise.resolve());
const mockReloadMe = jest.fn(() => Promise.resolve(null));
let mockUser = { email: 'asha@example.com', hasPassword: true, deletionScheduledFor: null as string | null };
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ state: { status: 'signedIn', user: mockUser }, signOut: mockSignOut, reloadMe: mockReloadMe }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('react-native-safe-area-context', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use imports
  const { View } = require('react-native');
  return { SafeAreaView: View };
});

const mockRequestMutate = jest.fn();
const mockCodeMutate = jest.fn();
const mockCancelMutate = jest.fn();
let mockCodeSent = false;
const mockSaveNotice = jest.fn(() => Promise.resolve());
jest.mock('@/features/privacy/deletion', () => {
  const actual = jest.requireActual('@/features/privacy/deletion');
  return {
    ...actual,
    deletionNotice: { save: (...a: unknown[]) => mockSaveNotice(...(a as [])), read: jest.fn(), clear: jest.fn() },
    useRequestDeletion: () => ({ mutate: mockRequestMutate, isPending: false, isError: false }),
    useSendDeletionCode: () => ({
      mutate: mockCodeMutate,
      isPending: false,
      isError: false,
      isSuccess: mockCodeSent,
      data: mockCodeSent ? { expiresAt: '2026-12-23T10:15:00.000Z' } : undefined,
    }),
    useCancelDeletion: () => ({ mutate: mockCancelMutate, isPending: false, isError: false }),
  };
});

const renderIt = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { email: 'asha@example.com', hasPassword: true, deletionScheduledFor: null };
  mockCodeSent = false;
});

describe('Delete account', () => {
  it('explains what is erased, the 30-day grace and Play subscriptions', async () => {
    await renderIt(<DeleteAccountScreen />);
    expect(screen.getByText(/30 days to change your mind/)).toBeTruthy();
    expect(screen.getByText(/Weight, measurements, sleep and steps/)).toBeTruthy();
    expect(screen.getByText(/cancel it separately in Google Play/)).toBeTruthy();
  });

  it('asks for the password and the acknowledgement before sending anything', async () => {
    await renderIt(<DeleteAccountScreen />);
    await fireEvent.press(screen.getByLabelText('Delete my account'));
    expect(screen.getByText('Enter this to continue.')).toBeTruthy();
    expect(screen.getByText('Tick this to continue.')).toBeTruthy();
    expect(mockRequestMutate).not.toHaveBeenCalled();
  });

  it('confirms with the password, then saves the notice and signs out', async () => {
    await renderIt(<DeleteAccountScreen />);
    await fireEvent.changeText(screen.getByLabelText('Your password'), 'correct horse');
    await fireEvent.press(screen.getByLabelText('I understand my account and data will be erased after 30 days'));
    await fireEvent.press(screen.getByLabelText('Delete my account'));
    expect(mockRequestMutate).toHaveBeenCalledWith({ password: 'correct horse' }, expect.any(Object));
    const { onSuccess } = mockRequestMutate.mock.calls[0][1];
    await onSuccess({ status: 'scheduled', requestedAt: 'x', scheduledFor: '2027-01-22T10:00:00.000Z' });
    expect(mockSaveNotice).toHaveBeenCalledWith('2027-01-22T10:00:00.000Z');
    expect(mockSignOut).toHaveBeenCalled();
  });

  it('uses an emailed code for Google-only accounts', async () => {
    mockUser = { ...mockUser, hasPassword: false };
    const view = await renderIt(<DeleteAccountScreen />);
    expect(screen.queryByLabelText('Your password')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Email me a code'));
    expect(mockCodeMutate).toHaveBeenCalled();
    mockCodeSent = true;
    await view.rerender(
      <ThemeProvider>
        <DeleteAccountScreen />
      </ThemeProvider>,
    );
    await fireEvent.changeText(screen.getByLabelText('6-digit code'), '12 34-56');
    await fireEvent.press(screen.getByLabelText('I understand my account and data will be erased after 30 days'));
    await fireEvent.press(screen.getByLabelText('Delete my account'));
    expect(mockRequestMutate).toHaveBeenCalledWith({ code: '123456' }, expect.any(Object));
  });
});

describe('Deletion banner', () => {
  it('is hidden unless deletion is scheduled', async () => {
    await renderIt(<DeletionBanner />);
    expect(screen.queryByText('Cancel deletion')).toBeNull();
  });

  it('shows the date and cancels, then reloads the account', async () => {
    mockUser = { ...mockUser, deletionScheduledFor: new Date(Date.now() + 10 * 86_400_000).toISOString() };
    await renderIt(<DeletionBanner />);
    expect(screen.getByText(/in 10 days/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Cancel deletion'));
    expect(mockCancelMutate).toHaveBeenCalled();
    await mockCancelMutate.mock.calls[0][1].onSuccess();
    expect(mockReloadMe).toHaveBeenCalled();
  });
});
