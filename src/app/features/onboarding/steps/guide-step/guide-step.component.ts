import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppButtonComponent } from '../../../../shared/components/app-button/app-button.component';
import { ButtonVariant } from '../../../../core/enums';

export interface GuideStepLink {
  label: string;
  route: string;
}

@Component({
  selector: 'app-guide-step',
  standalone: true,
  imports: [AppButtonComponent, RouterLink],
  templateUrl: './guide-step.component.html',
  styleUrl: '../onboarding-steps.shared.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideStepComponent {
  readonly ButtonVariant = ButtonVariant;

  readonly title = input.required<string>();
  readonly lead = input.required<string>();
  readonly bullets = input<string[]>([]);
  readonly links = input<GuideStepLink[]>([]);
  readonly primaryLabel = input('Continue');
  readonly optionalNote = input<string | null>(null);
  readonly showSkip = input(true);

  readonly next = output<void>();
  readonly back = output<void>();
  readonly skipStep = output<void>();
}
