import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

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
