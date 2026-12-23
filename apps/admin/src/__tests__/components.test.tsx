// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ActionResult } from '@/lib/action-result';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh, replace: vi.fn() }),
  usePathname: () => '/users/1',
}));
const stepUpAction = vi.fn<(f: FormData) => Promise<ActionResult>>();
vi.mock('@/actions/session', () => ({ stepUpAction: (f: FormData) => stepUpAction(f) }));
vi.mock('@/actions/config', () => ({ saveConfig: vi.fn() }));
vi.mock('@/actions/content', () => ({ searchFoods: vi.fn(async () => []), createItem: vi.fn(), saveDraft: vi.fn() }));

// jsdom has no <dialog> modal support
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const { AdminForm, ReasonField, Submit } = await import('@/components/AdminForm');
const { ConfigForm } = await import('@/components/config/ConfigForm');
const { FieldInput } = await import('@/components/content/FieldInput');

describe('AdminForm', () => {
  it('asks for a code on STEP_UP_REQUIRED and retries the same submission', async () => {
    const action = vi
      .fn<(f: FormData) => Promise<ActionResult>>()
      .mockResolvedValueOnce({ status: 'stepUp' })
      .mockResolvedValueOnce({ status: 'success', message: 'Shown below.' });
    stepUpAction.mockResolvedValue({ status: 'success' });
    render(
      <AdminForm action={action}>
        <ReasonField />
        <Submit>Reveal</Submit>
      </AdminForm>,
    );
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Ticket 12' } });
    await act(async () => fireEvent.click(screen.getByText('Reveal')));
    expect(await screen.findByText('Confirm it’s you')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    await act(async () => fireEvent.click(screen.getByText('Confirm')));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect((action.mock.calls[1]![0] as FormData).get('reason')).toBe('Ticket 12');
    expect(stepUpAction.mock.calls[0]![0].get('code')).toBe('123456');
    expect(await screen.findByText('Shown below.')).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it('keeps the dialog open with a message when the code is wrong', async () => {
    stepUpAction.mockResolvedValue({ status: 'error', message: 'That code didn’t work.' });
    render(
      <AdminForm action={vi.fn(async () => ({ status: 'stepUp' as const }))}>
        <Submit>Go</Submit>
      </AdminForm>,
    );
    await act(async () => fireEvent.click(screen.getByText('Go')));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '000000' } });
    await act(async () => fireEvent.click(screen.getByText('Confirm')));
    expect(await screen.findByText('That code didn’t work.')).toBeTruthy();
  });

  it('goes to sign-in when the admin session has ended', async () => {
    render(
      <AdminForm action={vi.fn(async () => ({ status: 'signedOut' as const, reason: 'expired' }))}>
        <Submit>Go</Submit>
      </AdminForm>,
    );
    await act(async () => fireEvent.click(screen.getByText('Go')));
    expect(push).toHaveBeenCalledWith('/session-ended?reason=expired&next=%2Fusers%2F1');
  });

  it('shows field errors from the server under the field', async () => {
    render(
      <AdminForm
        action={vi.fn(async () => ({
          status: 'error' as const,
          message: 'Give a reason.',
          fields: { reason: 'Required' },
        }))}
      >
        <ReasonField />
        <Submit>Go</Submit>
      </AdminForm>,
    );
    await act(async () => fireEvent.click(screen.getByText('Go')));
    expect(await screen.findByText('Required')).toBeTruthy();
    expect(screen.getByLabelText(/Reason/).getAttribute('aria-invalid')).toBe('true');
  });
});

describe('ConfigForm', () => {
  const schema = {
    type: 'object',
    properties: { enabled: { type: 'boolean' }, maxPerScreen: { type: 'integer', minimum: 0, maximum: 3 } },
    required: ['enabled', 'maxPerScreen'],
  };
  it('renders typed inputs from the schema and sends the value as JSON with a reason', () => {
    const { container } = render(
      <ConfigForm
        configKey="ads.settings"
        schema={schema}
        value={{ enabled: false, maxPerScreen: 1 }}
        version={2}
        label="Ads"
      />,
    );
    expect(screen.getByLabelText('Enabled')).toBeTruthy();
    const n = screen.getByLabelText('Max per screen') as HTMLInputElement;
    expect(n.type).toBe('number');
    expect(screen.queryByText(/needs a fresh code/)).toBeNull(); // nothing to save yet
    fireEvent.change(n, { target: { value: '5' } });
    expect(screen.getByText('at most 3')).toBeTruthy();
    expect(screen.getByText(/needs a fresh code/)).toBeTruthy();
    const hidden = container.querySelector('input[name=value]') as HTMLInputElement;
    expect(JSON.parse(hidden.value)).toEqual({ enabled: false, maxPerScreen: 5 });
  });
});

describe('content FieldInput', () => {
  it('edits English and Hindi side by side and shows API messages inline', () => {
    const onChange = vi.fn();
    render(
      <FieldInput
        field={{ kind: 'localized', path: 'name', label: 'Name' }}
        doc={{ name: { en: 'Oats', hi: 'जई' } }}
        base=""
        errors={['name: English name is required']}
        onChange={onChange}
      />,
    );
    const hi = screen.getByLabelText(/Hindi/) as HTMLInputElement;
    expect(hi.value).toBe('जई');
    expect(hi.lang).toBe('hi');
    fireEvent.change(hi, { target: { value: '' } });
    expect(onChange).toHaveBeenCalledWith('name', { en: 'Oats' });
    expect(screen.getByText('name: English name is required')).toBeTruthy();
  });
});
