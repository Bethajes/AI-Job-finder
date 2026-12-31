import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ActionDialog } from '@/components/ActionDialog';

const action = {
  title: 'Take this job down?',
  description: 'The employer is told why.',
  confirmLabel: 'Take down',
  note: { label: 'Reason', required: true },
};

it('needs a reason before it acts, and closes afterwards', async () => {
  const run = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(<ActionDialog action={{ ...action, run }} onClose={onClose} />);

  const confirm = screen.getByRole('button', { name: 'Take down' });
  await user.type(screen.getByLabelText('Reason'), '   ');
  expect(confirm).toBeDisabled();
  await user.type(screen.getByLabelText('Reason'), 'Asks for money');
  await user.click(confirm);

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(run).toHaveBeenCalledWith('Asks for money');
});

it('stays open when it did not work, so that the reason is not lost', async () => {
  const onClose = vi.fn();
  const run = vi.fn().mockRejectedValue(new Error('offline'));
  const user = userEvent.setup();
  render(<ActionDialog action={{ ...action, run }} onClose={onClose} />);
  await user.type(screen.getByLabelText('Reason'), 'Scam');
  await user.click(screen.getByRole('button', { name: 'Take down' }));
  await waitFor(() => expect(run).toHaveBeenCalled());
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Reason')).toHaveValue('Scam');
});
