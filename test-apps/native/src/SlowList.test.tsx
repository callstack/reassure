import { render, screen } from '@testing-library/react-native';
import * as React from 'react';
import { SlowList } from './SlowList';

test('SlowList', async () => {
  await render(<SlowList count={10} />);

  const items = screen.getAllByText(/Item/i);
  expect(items).toHaveLength(10);
});
