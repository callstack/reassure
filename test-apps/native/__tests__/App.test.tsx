/**
 * @format
 */

import { render, screen } from '@testing-library/react-native';
import React from 'react';
import App from '../src/App';

test('renders correctly', async () => {
  await render(<App />);

  expect(screen.getByText('Test App')).toBeTruthy();
});
