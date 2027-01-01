import React from 'react';
import axios from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoginForm from './LoginForm';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

beforeEach(() => localStorage.clear());

function logIn() {
  fireEvent.change(screen.getByPlaceholderText('Username'), { target: { value: 'tester' } });
  fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Login' }));
}

test('sends the username and password, then stores the token and role', async () => {
  axios.post.mockResolvedValue({ data: { access_token: 'test-token', role: 'beta' } });
  const onLogin = jest.fn();
  render(<LoginForm onLogin={onLogin} />);

  logIn();

  await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith('/api/auth/login', { username: 'tester', password: 'test-password' });
  expect(localStorage.getItem('token')).toBe('test-token');
  expect(localStorage.getItem('role')).toBe('beta');
});

test('shows an error and stores nothing when the login is refused', async () => {
  axios.post.mockRejectedValue(new Error('401'));
  const onLogin = jest.fn();
  render(<LoginForm onLogin={onLogin} />);

  logIn();

  expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
  expect(onLogin).not.toHaveBeenCalled();
  expect(localStorage.getItem('token')).toBeNull();
});
