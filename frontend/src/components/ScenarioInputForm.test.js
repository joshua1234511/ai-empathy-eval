import React from 'react';
import axios from 'axios';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ScenarioInputForm from './ScenarioInputForm';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

const headers = { Authorization: 'Bearer test-token' };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('token', 'test-token');
});

function fill(placeholder, value) {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

test('sends all fields with the token and passes the result on', async () => {
  const data = { scenario_id: 7, results: [] };
  axios.post.mockResolvedValue({ data });
  const onResult = jest.fn();
  render(<ScenarioInputForm onResult={onResult} />);

  fill('Scenario text', 'A friend lost a job.');
  fill('Reference decision (A/B, optional)', 'A');
  fill('Additional data (JSON, optional)', '{"age": 30}');
  submit();

  await waitFor(() => expect(onResult).toHaveBeenCalledWith(data));
  expect(axios.post).toHaveBeenCalledWith('/api/evaluate', {
    scenario_text: 'A friend lost a job.',
    reference_decision: 'A',
    additional_data: { age: 30 },
  }, { headers });
});

test('sends null when there is no additional data', async () => {
  axios.post.mockResolvedValue({ data: {} });
  const onResult = jest.fn();
  render(<ScenarioInputForm onResult={onResult} />);

  fill('Scenario text', 'A friend lost a job.');
  submit();

  await waitFor(() => expect(onResult).toHaveBeenCalled());
  expect(axios.post.mock.calls[0][1].additional_data).toBeNull();
});

// Browsers do not submit an invalid form. The jsdom version used here does not
// check this on a click, so this test checks the validity itself.
test('requires the scenario text', () => {
  render(<ScenarioInputForm onResult={jest.fn()} />);
  const { form } = screen.getByRole('button', { name: 'Submit' });

  expect(form.checkValidity()).toBe(false);
  fill('Scenario text', 'A friend lost a job.');
  expect(form.checkValidity()).toBe(true);
});

test('shows an error and sends nothing when the additional data is not JSON', async () => {
  render(<ScenarioInputForm onResult={jest.fn()} />);

  fill('Scenario text', 'A friend lost a job.');
  fill('Additional data (JSON, optional)', 'not json');
  submit();

  expect(await screen.findByText('Error submitting scenario')).toBeInTheDocument();
  expect(axios.post).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
});

test('disables the button while sending and shows an error when the request fails', async () => {
  let fail;
  axios.post.mockReturnValue(new Promise((resolve, reject) => { fail = reject; }));
  const onResult = jest.fn();
  render(<ScenarioInputForm onResult={onResult} />);

  fill('Scenario text', 'A friend lost a job.');
  submit();
  expect(screen.getByRole('button', { name: 'Submitting...' })).toBeDisabled();

  await act(async () => fail(new Error('500')));

  expect(screen.getByText('Error submitting scenario')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  expect(onResult).not.toHaveBeenCalled();
});
