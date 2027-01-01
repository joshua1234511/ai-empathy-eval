import React from 'react';
import axios from 'axios';
import { fireEvent, render, screen } from '@testing-library/react';
import HumanRatingUI from './HumanRatingUI';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

const results = [{ model: 'model-a' }, { model: 'model-b' }];
const headers = { Authorization: 'Bearer test-token' };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('token', 'test-token');
});

// The inputs come in pairs: empathy and explanation for each model.
function fill(values) {
  const inputs = screen.getAllByRole('spinbutton');
  values.forEach((value, i) => fireEvent.change(inputs[i], { target: { value } }));
}

const submitButton = () => screen.getByRole('button', { name: 'Submit Ratings' });

function rate(values) {
  fill(values);
  fireEvent.click(submitButton());
}

test('sends one rating per model as numbers, then thanks the user', async () => {
  axios.post.mockResolvedValue({ data: {} });
  const onRated = jest.fn();
  render(<HumanRatingUI scenarioId={7} results={results} onRated={onRated} />);

  rate(['4', '3', '5', '1']);

  expect(await screen.findByText('Thank you for rating!')).toBeInTheDocument();
  expect(onRated).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledTimes(2);
  expect(axios.post).toHaveBeenCalledWith('/api/rate', { scenario_id: 7, model: 'model-a', empathy: 4, explanation: 3 }, { headers });
  expect(axios.post).toHaveBeenCalledWith('/api/rate', { scenario_id: 7, model: 'model-b', empathy: 5, explanation: 1 }, { headers });
});

// Browsers do not submit an invalid form. The jsdom version used here does not
// check this on a click, so these tests check the validity itself.
test.each([
  ['complete ratings from 1 to 5', ['4', '3', '5', '1'], true],
  ['a missing rating', ['4', '3', '5'], false],
  ['a rating above 5', ['4', '3', '5', '6'], false],
  ['a rating below 1', ['4', '3', '5', '0'], false],
])('form validity with %s', (name, values, valid) => {
  render(<HumanRatingUI scenarioId={7} results={results} onRated={jest.fn()} />);

  fill(values);

  expect(submitButton().form.checkValidity()).toBe(valid);
});

test('shows an error and keeps the form when a request fails', async () => {
  axios.post.mockResolvedValueOnce({ data: {} }).mockRejectedValueOnce(new Error('500'));
  const onRated = jest.fn();
  render(<HumanRatingUI scenarioId={7} results={results} onRated={onRated} />);

  rate(['4', '3', '5', '1']);

  expect(await screen.findByText('Error submitting ratings')).toBeInTheDocument();
  expect(onRated).not.toHaveBeenCalled();
  expect(submitButton()).toBeEnabled();
});

test('sends only the unsaved ratings again after a failure', async () => {
  axios.post.mockRejectedValueOnce(new Error('500')).mockResolvedValue({ data: {} });
  const onRated = jest.fn();
  render(<HumanRatingUI scenarioId={7} results={results} onRated={onRated} />);

  rate(['4', '3', '5', '1']);
  await screen.findByText('Error submitting ratings');

  // model-b is saved, so it can no longer be changed.
  const inputs = screen.getAllByRole('spinbutton');
  expect(inputs[0]).toBeEnabled();
  expect(inputs[1]).toBeEnabled();
  expect(inputs[2]).toBeDisabled();
  expect(inputs[3]).toBeDisabled();

  fireEvent.click(submitButton());

  expect(await screen.findByText('Thank you for rating!')).toBeInTheDocument();
  expect(axios.post.mock.calls.map(call => call[1].model)).toEqual(['model-a', 'model-b', 'model-a']);
  expect(onRated).toHaveBeenCalledTimes(1);
});
