export interface OnboardingStatusDto {
  currentStep: number;
  isCompleted: boolean;
  isSkipped: boolean;
  completedAt?: string | null;
  shouldShowWizard: boolean;
  completedSteps?: number[];
  lastResumedAt?: string | null;
  totalSteps?: number;
}

export interface SaveOnboardingProgressRequest {
  currentStep: number;
  isSkipped?: boolean;
  resumeLater?: boolean;
  completedSteps?: number[];
}

export interface OnboardingBusinessProfileDto {
  name: string;
  logoUrl?: string | null;
  website?: string | null;
  industry: string;
  description?: string | null;
  phone?: string | null;
  address?: string | null;
  currency: string;
  timezone: string;
  financialYearStartMonth: number;
}

export interface SaveOnboardingBusinessProfileRequest {
  name: string;
  logoUrl?: string | null;
  website?: string | null;
  industry: string;
  description?: string | null;
  phone?: string | null;
  address?: string | null;
  currency: string;
  timezone: string;
  financialYearStartMonth: number;
}

export const ONBOARDING_TOTAL_STEPS = 9;

export const ONBOARDING_STEP_LABELS = [
  'Welcome',
  'Business setup',
  'Locations',
  'Categories',
  'Import data',
  'Your plan',
  'AI team',
  'Integrations',
  'Complete',
] as const;

export const ONBOARDING_INDUSTRIES = [
  'Electronics & mobiles',
  'Grocery & kiryana',
  'Fashion & clothing',
  'Pharmacy',
  'Hardware & tools',
  'Restaurant / cafe',
  'Wholesale / distribution',
  'Services',
  'Other',
] as const;

export const ONBOARDING_TIMEZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Kolkata',
  'UTC',
] as const;

export const ONBOARDING_CURRENCIES = ['PKR', 'USD', 'AED', 'SAR', 'EUR', 'GBP'] as const;
