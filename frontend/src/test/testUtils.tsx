import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../App';
import { mockRepository } from '../mock/repository';
import { AppRoutes } from '../routes/AppRoutes';
import { authService } from '../services/authService';

export async function seedDemoAuth(): Promise<void> {
  await authService.loginWithDemoAccount();
}

export async function clearDemoAuth(): Promise<void> {
  await authService.logout();
}

export function resetTestState(): void {
  window.localStorage.clear();
  mockRepository.reset();
}

export function renderAtRoute(route: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}
