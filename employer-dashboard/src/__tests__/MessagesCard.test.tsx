import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { MessagesCard } from '@/components/applicants/MessagesCard';
import api from '@/lib/api';
import type { ChatMessage } from '@/types';

const message: ChatMessage = {
  id: 'm1',
  body: 'Is the job in Adama?',
  is_removed: false,
  from_applicant: true,
  sender_name: 'Sara Tesfaye',
  read_at: '2026-12-02T08:00:00Z',
  created_at: '2026-12-02T07:00:00Z',
  is_reported: false,
};

function show(items: ChatMessage[], can_write = true, is_blocked = false) {
  vi.spyOn(api, 'get').mockResolvedValue({ data: { items, can_write, is_blocked, page: 1, has_next: false } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MessagesCard applicationId="a1" company="Abay" />
    </QueryClientProvider>
  );
}

afterEach(() => vi.restoreAllMocks());

it('sends an answer once there is something to send', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} });
  const user = userEvent.setup();
  show([message, { ...message, id: 'm0', from_applicant: false, sender_name: null, body: 'Hi' }]);
  // Oldest first, and the company's name when a colleague is gone.
  const items = await screen.findAllByRole('listitem');
  expect(items.map((item) => item.textContent)).toEqual([
    expect.stringContaining('HiAbay'),
    expect.stringContaining('Is the job in Adama?'),
  ]);
  const button = screen.getByRole('button', { name: 'Send message' });
  expect(button).toBeDisabled();
  await user.type(screen.getByLabelText('Your message'), ' Yes ');
  await user.click(button);
  await waitFor(() => expect(screen.getByLabelText('Your message')).toHaveValue(''));
  // What was already read is not marked again.
  expect(post.mock.calls).toEqual([['/applications/a1/messages', { body: 'Yes' }]]);
});

it('marks new messages as seen, once', async () => {
  const post = vi.spyOn(api, 'post').mockImplementation(async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { items: [message], can_write: true, page: 1, has_next: false },
    });
    return { data: {} };
  });
  show([{ ...message, read_at: null }]);
  await waitFor(() => expect(post.mock.calls).toEqual([['/applications/a1/messages/read']]));
});

it('asks for a reason before a report', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} });
  const user = userEvent.setup();
  show([message]);
  await user.click(await screen.findByRole('button', { name: 'Report' }));
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByRole('button', { name: 'Send report' })).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});

it('can only be read when it is closed', async () => {
  show([{ ...message, body: null, is_removed: true }], false);
  expect(await screen.findByText('This conversation is closed.')).toBeInTheDocument();
  expect(screen.getByText('Removed by JobFinder')).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

it('blocks after a question, and allows messages again', async () => {
  const request = vi.spyOn(api, 'request').mockResolvedValue({ data: {} });
  const user = userEvent.setup();
  show([message]);
  await user.click(await screen.findByRole('button', { name: 'Block messages' }));
  expect(request).not.toHaveBeenCalled();
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { items: [message], can_write: false, is_blocked: true, page: 1, has_next: false },
  });
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Block' }));
  await user.click(await screen.findByRole('button', { name: 'Unblock' }));
  expect(screen.queryByLabelText('Your message')).toBeNull();
  expect(request.mock.calls.map(([{ method, url }]) => [method, url])).toEqual([
    ['put', '/applications/a1/messages/block'],
    ['delete', '/applications/a1/messages/block'],
  ]);
});
