import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, catchError, of } from 'rxjs';
import { OnboardingService } from '../services/onboarding.service';
import { ROUTES } from '../constants/route.constants';

/**
 * Soft gate: incomplete onboarding no longer hard-blocks the app shell.
 * Post-login still opens the wizard; the dashboard shows a Continue setup banner.
 * Owners can resume later, import data, and return without being trapped.
 */
export const onboardingRedirectGuard: CanActivateFn = () => true;

export const onboardingWizardGuard: CanActivateFn = () => {
  const onboardingService = inject(OnboardingService);
  const router = inject(Router);

  return onboardingService.getStatus().pipe(
    map((status) => {
      if (status.isCompleted) {
        return router.createUrlTree([ROUTES.dashboard]);
      }
      return true;
    }),
    catchError(() => of(true)),
  );
};
