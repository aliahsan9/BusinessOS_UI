import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppButtonComponent } from '../../../../shared/components/app-button/app-button.component';
import { ButtonVariant } from '../../../../core/enums';
import { ROUTES } from '../../../../core/constants/route.constants';

@Component({
  selector: 'app-welcome-step',
  standalone: true,
  imports: [AppButtonComponent, RouterLink],
  templateUrl: './welcome-step.component.html',
  styleUrl: './welcome-step.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeStepComponent {
  readonly ButtonVariant = ButtonVariant;
  readonly agencySetup = ROUTES.onboarding.agency;

  readonly next = output<void>();
  readonly skip = output<void>();
  readonly resumeLater = output<void>();

  readonly features = [
    { icon: 'bi-box-seam', title: 'Products & stock', description: 'Keep your catalog and stock levels up to date in one place.' },
    { icon: 'bi-handshake', title: 'Customers', description: 'Save customer names, phones, and purchase history.' },
    { icon: 'bi-cart-check', title: 'Sales & orders', description: 'Record sales, track order status, and see what is owed.' },
    { icon: 'bi-receipt', title: 'Invoices & payments', description: 'Send invoices and record cash, bank, or mobile payments.' },
    { icon: 'bi-truck', title: 'Suppliers & buying', description: 'Create purchase orders and receive stock from suppliers.' },
    { icon: 'bi-cash-stack', title: 'Expenses', description: 'Record rent, utilities, and other business costs.' },
    { icon: 'bi-graph-up', title: 'Reports', description: 'See sales, profit, and stock health without spreadsheets.' },
  ];
}
