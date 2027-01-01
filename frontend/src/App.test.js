import React from 'react';
import axios from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

beforeEach(() => localStorage.clear());

test('shows the login form when nobody is logged in', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  expect(screen.queryByText('AI Empathy Eval')).not.toBeInTheDocument();
});

test('shows the evaluation page to a logged-in user and logs them out', () => {
  localStorage.setItem('token', 'test-token');
  localStorage.setItem('role', 'user');
  render(<App />);
  expect(screen.getByRole('heading', { name: 'AI Empathy Eval' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

  expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  expect(localStorage.getItem('token')).toBeNull();
  expect(localStorage.getItem('role')).toBeNull();
});

describe('with two scenarios', () => {
  let scenarioId;

  beforeEach(() => {
    scenarioId = 0;
    localStorage.setItem('token', 'test-token');
    axios.post.mockImplementation(async url => (url === '/api/evaluate'
      ? { data: { scenario_id: ++scenarioId, results: [{ model: 'model-a', decision: 'A', rationale: 'Reason' }] } }
      : { data: {} }));
  });

  async function submitScenario(id) {
    fireEvent.change(screen.getByPlaceholderText('Scenario text'), { target: { value: `Scenario ${id}` } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(scenarioId).toBe(id));
    await screen.findByRole('button', { name: 'Submit' });
  }

  test('the second one can be rated after the first', async () => {
    render(<App />);
    for (const id of [1, 2]) {
      await submitScenario(id);
      expect(screen.queryByText('Ratings submitted. Thank you!')).not.toBeInTheDocument();
      screen.getAllByRole('spinbutton').forEach(input => fireEvent.change(input, { target: { value: '4' } }));
      fireEvent.click(screen.getByRole('button', { name: 'Submit Ratings' }));
      expect(await screen.findByText('Ratings submitted. Thank you!')).toBeInTheDocument();
    }

    const rated = axios.post.mock.calls.filter(([url]) => url === '/api/rate').map(([, body]) => body.scenario_id);
    expect(rated).toEqual([1, 2]);
  });

  test('ratings typed for the first one are not kept for the second', async () => {
    render(<App />);
    await submitScenario(1);
    fireEvent.change(screen.getAllByRole('spinbutton')[0], { target: { value: '2' } });
    await submitScenario(2);

    expect(screen.getAllByRole('spinbutton')[0]).toHaveValue(null);
  });
});
