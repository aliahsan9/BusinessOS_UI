import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppButtonComponent } from '../../../../shared/components/app-button/app-button.component';
import { ButtonVariant } from '../../../../core/enums';
import { ROUTES } from '../../../../core/constants/route.constants';

@Component({
  selector: 'app-completion-step',
  standalone: true,
  imports: [RouterLink, AppButtonComponent],
  templateUrl: './completion-step.component.html',
  styleUrl: './completion-step.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompletionStepComponent {
  readonly ButtonVariant = ButtonVariant;
  readonly routes = ROUTES;
  readonly finish = output<void>();

  readonly quickActions = [
    { label: 'Add a customer', route: ROUTES.customers.create, icon: 'bi-handshake' },
    { label: 'Record a sale', route: ROUTES.orders.create, icon: 'bi-cart-check' },
    { label: 'Import data', route: ROUTES.settings.importData, icon: 'bi-upload' },
    { label: 'Open Dashboard', route: ROUTES.dashboard, icon: 'bi-bar-chart' },
  ];
}
