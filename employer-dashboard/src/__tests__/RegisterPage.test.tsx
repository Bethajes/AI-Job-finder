import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import RegisterPage from '@/app/(auth)/register/page';
import api from '@/lib/api';

const register = vi.fn();
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ register }) }));

async function fillAndSend(terms_url: string | null) {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { terms_url, privacy_url: terms_url, support_email: null },
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RegisterPage />
    </QueryClientProvider>
  );
  if (terms_url) await screen.findByRole('checkbox');
  await user.type(screen.getByLabelText('First name'), 'Dawit');
  await user.type(screen.getByLabelText('Last name'), 'Bekele');
  await user.type(screen.getByLabelText('Work email'), 'dawit@example.com');
  await user.type(screen.getByLabelText('Password'), 'a-long-password');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  return user;
}

afterEach(() => {
  vi.restoreAllMocks();
  register.mockClear();
});

it('needs the terms once there are any', async () => {
  const user = await fillAndSend('https://example.com/terms');
  expect(await screen.findByText('Accept them to create an account.')).toBeInTheDocument();
  expect(register).not.toHaveBeenCalled();
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
  expect(register.mock.calls[0][0]).toMatchObject({ accepts_terms: true });
});

it('does not mention terms before there are any', async () => {
  await fillAndSend(null);
  await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('checkbox')).toBeNull();
});
