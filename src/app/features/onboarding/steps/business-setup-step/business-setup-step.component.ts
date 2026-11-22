import { ChangeDetectionStrategy, Component, OnInit, output, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AppButtonComponent } from '../../../../shared/components/app-button/app-button.component';
import { AppInputComponent } from '../../../../shared/components/app-input/app-input.component';
import { ButtonVariant } from '../../../../core/enums';
import { OnboardingService } from '../../../../core/services/onboarding.service';
import {
  ONBOARDING_CURRENCIES,
  ONBOARDING_INDUSTRIES,
  ONBOARDING_TIMEZONES,
  OnboardingBusinessProfileDto,
} from '../../../../core/models/onboarding.model';
import { getFieldError } from '../../../../shared/validators/form.validators';

@Component({
  selector: 'app-business-setup-step',
  standalone: true,
  imports: [ReactiveFormsModule, AppButtonComponent, AppInputComponent],
  templateUrl: './business-setup-step.component.html',
  styleUrl: './business-setup-step.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusinessSetupStepComponent implements OnInit {
  readonly ButtonVariant = ButtonVariant;
  readonly industries = ONBOARDING_INDUSTRIES;
  readonly currencies = ONBOARDING_CURRENCIES;
  readonly timezones = ONBOARDING_TIMEZONES;
  readonly months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July (Pakistan FY)' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];

  private readonly fb = inject(FormBuilder);
  private readonly onboardingService = inject(OnboardingService);

  readonly saving = signal(false);
  readonly loading = signal(true);

  readonly next = output<void>();
  readonly back = output<void>();
  readonly skipStep = output<void>();

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    logoUrl: [''],
    website: [''],
    industry: ['Electronics & mobiles', Validators.required],
    description: [''],
    phone: [''],
    address: [''],
    currency: ['PKR', Validators.required],
    timezone: ['Asia/Karachi', Validators.required],
    financialYearStartMonth: [7, Validators.required],
  });

  getFieldError = getFieldError;

  ngOnInit(): void {
    this.onboardingService.getBusinessProfile().subscribe({
      next: (profile) => this.patchForm(profile),
      error: () => this.loading.set(false),
      complete: () => this.loading.set(false),
    });
  }

  saveAndContinue(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const value = this.form.getRawValue();
    this.onboardingService
      .saveBusinessProfile({
        name: value.name,
        logoUrl: value.logoUrl || null,
        website: value.website || null,
        industry: value.industry,
        description: value.description || null,
        phone: value.phone || null,
        address: value.address || null,
        currency: value.currency,
        timezone: value.timezone,
        financialYearStartMonth: Number(value.financialYearStartMonth) || 7,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.next.emit();
        },
        error: () => this.saving.set(false),
      });
  }

  private patchForm(profile: OnboardingBusinessProfileDto): void {
    this.form.patchValue({
      name: profile.name,
      logoUrl: profile.logoUrl ?? '',
      website: profile.website ?? '',
      industry: profile.industry || 'Electronics & mobiles',
      description: profile.description ?? '',
      phone: profile.phone ?? '',
      address: profile.address ?? '',
      currency: profile.currency || 'PKR',
      timezone: profile.timezone || 'Asia/Karachi',
      financialYearStartMonth: profile.financialYearStartMonth || 7,
    });
  }
}
