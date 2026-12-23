import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { queryClient } from '@/api/query';
import { AuthProvider, useAuth } from '../AuthProvider';

const mockRefresh = jest.fn<Promise<boolean>, []>();
const mockGetRefresh = jest.fn<Promise<string | null>, []>();
jest.mock('@/api/client', () => ({
  api: { refresh: () => mockRefresh(), GET: jest.fn(), POST: jest.fn(), PATCH: jest.fn() },
  tokens: {
    getRefreshToken: () => mockGetRefresh(),
    clear: jest.fn(),
    save: jest.fn(),
    onSignedOut: () => () => undefined,
  },
}));
jest.mock('@/i18n', () => ({ setLanguage: jest.fn() }));

// Cached queries hold garbage-collection timers that would keep Jest running.
afterAll(() => queryClient.clear());

function Probe() {
  const { state } = useAuth();
  return <Text>{state.status === 'signedIn' ? `in:${state.user.email}` : state.status}</Text>;
}

describe('session restore', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('opens offline with the last known account when a session is stored', async () => {
    mockRefresh.mockResolvedValue(false);
    mockGetRefresh.mockResolvedValue('refresh-token');
    await AsyncStorage.setItem('nutrix.me', JSON.stringify({ id: 'u1', email: 'asha@example.com' }));
    const view = await render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByText('in:asha@example.com')).toBeTruthy());
    // Stops the background retry timer.
    await view.unmount();
  });

  it('shows the signed-out screens when the server ended the session', async () => {
    mockRefresh.mockResolvedValue(false);
    mockGetRefresh.mockResolvedValue(null); // refresh rejected → tokens cleared
    await AsyncStorage.setItem('nutrix.me', JSON.stringify({ id: 'u1', email: 'asha@example.com' }));
    const view = await render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByText('signedOut')).toBeTruthy());
    // Stops the background retry timer.
    await view.unmount();
  });

  it('stays signed out offline when no account was ever loaded on this device', async () => {
    mockRefresh.mockResolvedValue(false);
    mockGetRefresh.mockResolvedValue('refresh-token');
    const view = await render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByText('signedOut')).toBeTruthy());
    // Stops the background retry timer.
    await view.unmount();
  });
});
