import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { ThemeProvider } from '@/theme/ThemeProvider';
import NewTicketScreen from '@/app/(app)/help/new';
import FeedbackScreen from '@/app/(app)/help/feedback';
import TicketScreen from '@/app/(app)/help/[id]';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use imports
  const { View } = require('react-native');
  return { SafeAreaView: View };
});
jest.mock('@/features/nutrition/sync', () => ({ useUserId: () => 'u1' }));

let mockParams: Record<string, string> = {};
const mockCreate = jest.fn();
const mockReply = jest.fn();
const mockFeedback = jest.fn();
let mockTicket: unknown = null;
let mockFeedbackSent = false;
jest.mock('@/features/support/api', () => {
  const actual = jest.requireActual('@/features/support/api');
  return {
    ...actual,
    useCreateTicket: () => ({ mutate: mockCreate, isPending: false, error: null }),
    useReply: () => ({ mutate: mockReply, isPending: false, error: null, isSuccess: false }),
    useSendFeedback: () => ({ mutate: mockFeedback, isPending: false, error: null, isSuccess: mockFeedbackSent }),
    useTicket: () => ({ isPending: false, isError: false, data: mockTicket, refetch: jest.fn() }),
  };
});

const renderIt = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockFeedbackSent = false;
});

describe('Contact support', () => {
  it('checks the form before sending', async () => {
    await renderIt(<NewTicketScreen />);
    await fireEvent.press(screen.getByText('Send'));
    expect(screen.getByText('Add a subject of at least 3 characters.')).toBeTruthy();
    expect(screen.getByText("Choose what it's about.")).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('sends subject, category and message', async () => {
    await renderIt(<NewTicketScreen />);
    await fireEvent.changeText(screen.getByLabelText('Subject'), 'Can’t log poha');
    await fireEvent.press(screen.getByText('Food and meal plans'));
    await fireEvent.changeText(screen.getByLabelText('Message'), 'Search shows nothing for poha.');
    await fireEvent.press(screen.getByText('Send'));
    expect(mockCreate).toHaveBeenCalledWith(
      { subject: 'Can’t log poha', category: 'nutrition', message: 'Search shows nothing for poha.' },
      expect.anything(),
    );
  });
});

describe('Rate NutriX', () => {
  it('needs a rating, and uses the one picked on Today', async () => {
    await renderIt(<FeedbackScreen />);
    await fireEvent.press(screen.getByText('Send feedback'));
    expect(screen.getByText('Choose a rating from 1 to 5.')).toBeTruthy();
    expect(mockFeedback).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('4 out of 5'));
    await fireEvent.press(screen.getByText('Send feedback'));
    expect(mockFeedback).toHaveBeenCalledWith({ rating: 4, message: '', screen: 'help' }, expect.anything());
  });

  it('starts from the prompt’s rating and screen', async () => {
    mockParams = { rating: '5', screen: 'today_nudge' };
    await renderIt(<FeedbackScreen />);
    await fireEvent.press(screen.getByText('Send feedback'));
    expect(mockFeedback).toHaveBeenCalledWith({ rating: 5, message: '', screen: 'today_nudge' }, expect.anything());
  });
});

describe('A request', () => {
  const base = {
    id: 't1',
    number: 42,
    subject: 'Can’t log poha',
    category: 'nutrition',
    lastMessageAt: '2027-01-02T10:00:00.000Z',
    createdAt: '2027-01-01T10:00:00.000Z',
    awaitingReply: false,
    messages: [
      { id: 'm1', author: 'user', body: 'Search shows nothing.', at: '2027-01-01T10:00:00.000Z' },
      { id: 'm2', author: 'staff', body: 'Fixed in the latest update.', at: '2027-01-02T10:00:00.000Z' },
    ],
  };

  it('shows the conversation and lets you reply', async () => {
    mockParams = { id: 't1' };
    mockTicket = { ...base, status: 'pending_user' };
    await renderIt(<TicketScreen />);
    expect(screen.getByText('Fixed in the latest update.')).toBeTruthy();
    expect(screen.getByText('Waiting for you')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your reply'), 'Works now, thanks');
    await fireEvent.press(screen.getByText('Send reply'));
    expect(mockReply).toHaveBeenCalledWith('Works now, thanks', expect.anything());
  });

  it('has no reply box once closed', async () => {
    mockParams = { id: 't1' };
    mockTicket = { ...base, status: 'closed' };
    await renderIt(<TicketScreen />);
    expect(screen.getByText('This request is closed. Write a new one if you need more help.')).toBeTruthy();
    expect(screen.queryByText('Send reply')).toBeNull();
  });
});
