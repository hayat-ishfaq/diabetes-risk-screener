import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { PredictionService, PredictionResponse, HealthResponse, UserProfile, ScreeningSummary, ScreeningDetail } from './prediction.service';
import { FEATURE_SCHEMA, FEATURE_GROUPS, FeatureMetadata, SAMPLE_PATIENT_PAYLOAD, BORDERLINE_PATIENT_PAYLOAD } from './feature-schema';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit {
  private fb = inject(FormBuilder);
  private predictionService = inject(PredictionService);
  private cdr = inject(ChangeDetectorRef);

  readonly featureGroups = FEATURE_GROUPS;
  readonly featureSchema = FEATURE_SCHEMA;

  form!: FormGroup;
  isLoading = false;
  backendOnline: boolean | null = null;
  healthInfo: HealthResponse | null = null;

  selectedGroup: string = 'ALL';
  activePreset: 'default' | 'sample' | 'borderline' = 'default';
  activeView: 'landing' | 'screener' | 'auth' | 'history' = 'landing';
  authMode: 'login' | 'signup' = 'login';
  authForm!: FormGroup;
  authError: string | null = null;
  authBusy = false;
  currentUser: UserProfile | null = null;
  history: ScreeningSummary[] = [];
  historyLoading = false;
  historyError: string | null = null;
  selectedScreening: ScreeningDetail | null = null;
  detailError: string | null = null;
  savedId: number | null = null;
  threshold = 0.5;
  predictionResult: PredictionResponse | null = null;
  errorMessage: string | null = null;

  ngOnInit(): void {
    this.initForm();
    this.initAuthForm();
    this.restoreSession();
    this.checkBackendHealth();
  }

  private initAuthForm(): void {
    this.authForm = this.fb.group({
      name: [''],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]]
    });
  }

  private restoreSession(): void {
    this.predictionService.getSession().subscribe({
      next: (user) => {
        this.currentUser = user;
        this.cdr.detectChanges();
      },
      error: () => {
        this.currentUser = null;
        this.cdr.detectChanges();
      }
    });
  }

  setView(view: 'landing' | 'screener' | 'auth' | 'history', mode?: 'login' | 'signup'): void {
    if (view === 'history' && !this.currentUser) {
      view = 'auth';
      mode = 'login';
      this.authError = 'Sign in to view your saved screenings.';
    } else {
      this.authError = null;
    }
    this.activeView = view;
    if (mode) {
      this.authMode = mode;
    }
    if (view === 'history') {
      this.loadHistory();
    }
    this.cdr.detectChanges();
  }

  setAuthMode(mode: 'login' | 'signup'): void {
    this.authMode = mode;
    this.authError = null;
    this.cdr.detectChanges();
  }

  onAuthSubmit(): void {
    if (this.authForm.invalid) {
      this.authForm.markAllAsTouched();
      this.authError = 'Please enter a valid email and a password of at least 8 characters.';
      return;
    }

    const { name, email, password } = this.authForm.getRawValue();
    const cleanEmail = String(email).trim().toLowerCase();
    let request;

    if (this.authMode === 'signup') {
      const cleanName = String(name || '').trim();
      if (!cleanName) {
        this.authError = 'Please enter your full name to create an account.';
        return;
      }
      request = this.predictionService.register(cleanName, cleanEmail, String(password));
    } else {
      request = this.predictionService.login(cleanEmail, String(password));
    }

    this.authBusy = true;
    request.subscribe({
      next: (user) => {
        this.authBusy = false;
        this.currentUser = user;
        this.authError = null;
        this.authForm.patchValue({ password: '' });
        this.activeView = 'screener';
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.authBusy = false;
        this.authError = this.describeAuthError(err);
        this.cdr.detectChanges();
      }
    });
  }

  private describeAuthError(err: { status?: number; error?: { error?: string } }): string {
    if (err.status === 401) return 'Incorrect email or password.';
    if (err.status === 409) return 'An account with this email already exists.';
    if (err.status === 400 && err.error?.error) return err.error.error;
    if (!err.status || err.status >= 500) return 'The account service is unreachable. Try again shortly.';
    return err.error?.error || 'Authentication failed.';
  }

  logout(): void {
    this.predictionService.logout().subscribe({
      complete: () => this.clearSignedInState(),
      error: () => this.clearSignedInState()
    });
  }

  private clearSignedInState(): void {
    this.currentUser = null;
    this.history = [];
    this.selectedScreening = null;
    this.predictionResult = null;
    this.savedId = null;
    if (this.activeView === 'history') {
      this.activeView = 'landing';
    }
    this.cdr.detectChanges();
  }

  loadHistory(): void {
    this.historyLoading = true;
    this.historyError = null;
    this.selectedScreening = null;
    this.predictionService.listScreenings().subscribe({
      next: (rows) => {
        this.history = rows;
        this.historyLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.historyLoading = false;
        if (err.status === 401) {
          this.currentUser = null;
          this.setView('auth', 'login');
          this.authError = 'Your session has expired. Please sign in again.';
          return;
        }
        this.historyError = 'Saved screenings could not be loaded.';
        this.cdr.detectChanges();
      }
    });
  }

  openScreening(id: number): void {
    this.detailError = null;
    this.predictionService.getScreening(id).subscribe({
      next: (detail) => {
        this.selectedScreening = detail;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.selectedScreening = null;
        this.detailError = err.status === 404 ? 'That screening was not found.' : 'The screening could not be loaded.';
        this.cdr.detectChanges();
      }
    });
  }

  closeScreening(): void {
    this.selectedScreening = null;
    this.detailError = null;
    this.cdr.detectChanges();
  }

  screeningRisk(detail: ScreeningDetail): number {
    return Math.round((detail.result.probabilities?.[1] ?? 0) * 1000) / 10;
  }

  private initForm(): void {
    const groupConfig: Record<string, [string | number, ValidatorFn[]]> = {};

    for (const f of this.featureSchema) {
      const validators = [];
      if (f.required) {
        validators.push(Validators.required);
      }
      if (f.kind === 'number') {
        if (f.min !== undefined) validators.push(Validators.min(f.min));
        if (f.max !== undefined) validators.push(Validators.max(f.max));
      }
      groupConfig[f.name] = [f.defaultValue, validators];
    }

    this.form = this.fb.group(groupConfig);
  }

  get visibleGroups(): string[] {
    if (this.selectedGroup === 'ALL') {
      return [...this.featureGroups];
    }
    return this.featureGroups.filter(g => g === this.selectedGroup);
  }

  selectGroup(group: string): void {
    this.selectedGroup = group;
  }

  getFeaturesByGroup(group: string): FeatureMetadata[] {
    return this.featureSchema.filter(f => f.group === group);
  }

  checkBackendHealth(): void {
    this.predictionService.getHealth().subscribe({
      next: (res) => {
        this.backendOnline = true;
        this.healthInfo = res;
        this.cdr.detectChanges();
      },
      error: () => {
        this.backendOnline = false;
        this.healthInfo = null;
        this.cdr.detectChanges();
      }
    });
  }

  loadSamplePatient(): void {
    this.form.patchValue(SAMPLE_PATIENT_PAYLOAD);
    this.form.markAsDirty();
    this.activePreset = 'sample';
    this.errorMessage = null;
    this.cdr.detectChanges();
  }

  loadBorderlinePatient(): void {
    this.form.patchValue(BORDERLINE_PATIENT_PAYLOAD);
    this.form.markAsDirty();
    this.activePreset = 'borderline';
    this.errorMessage = null;
    this.cdr.detectChanges();
  }

  resetForm(): void {
    const defaults: Record<string, string | number> = {};
    for (const f of this.featureSchema) {
      defaults[f.name] = f.defaultValue;
    }
    this.form.reset(defaults);
    this.threshold = 0.5;
    this.selectedGroup = 'ALL';
    this.activePreset = 'default';
    this.predictionResult = null;
    this.errorMessage = null;
    this.cdr.detectChanges();
  }

  onThresholdChange(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.threshold = Math.round(value * 100) / 100;
    if (this.predictionResult?.probabilities) {
      this.predictionResult = {
        ...this.predictionResult,
        threshold: this.threshold,
        prediction: this.predictionResult.probabilities[1] >= this.threshold ? 1 : 0,
      };
    }
    this.cdr.detectChanges();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.selectedGroup = 'ALL';
      this.errorMessage = 'Please review the highlighted clinical fields before running the assessment.';
      this.cdr.detectChanges();
      return;
    }

    if (!this.currentUser) {
      this.setView('auth', 'login');
      this.authError = 'Sign in to run an assessment. Each result is saved to your private history.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.savedId = null;
    this.cdr.detectChanges();

    const rawValues = this.form.getRawValue();
    const payload: Record<string, string | number> = {
      threshold: this.threshold,
    };
    for (const f of this.featureSchema) {
      const val = rawValues[f.name];
      if (f.kind === 'number') {
        payload[f.name] = Number(val);
      } else {
        payload[f.name] = val;
      }
    }

    this.predictionService.predict(payload).subscribe({
      next: (response) => {
        this.isLoading = false;
        this.predictionResult = response;
        this.savedId = response.id ?? null;
        this.backendOnline = true;
        this.cdr.detectChanges();

        setTimeout(() => {
          const el = document.getElementById('results-section');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 100);
      },
      error: (err) => {
        this.isLoading = false;
        if (err.status === 400 && err.error?.details) {
          this.errorMessage = `Validation error from API: ${JSON.stringify(err.error.details)}`;
        } else if (err.status === 401) {
          this.currentUser = null;
          this.setView('auth', 'login');
          this.authError = 'Your session has expired. Please sign in again.';
          return;
        } else if (err.status === 400 && err.error?.error) {
          this.errorMessage = `Validation error from API: ${err.error.error}`;
        } else if ([0, 404, 405, 502, 503, 504].includes(err.status)) {
          this.backendOnline = false;
          this.errorMessage =
            'Clinical inference API is unreachable (received HTTP ' +
            err.status +
            '). The assessment was not saved. Start Docker Compose, or run Flask (ml-service/app.py) and the PHP API, then retry.';
        } else {
          this.errorMessage =
            err.error?.error || 'An unexpected error occurred while running the assessment.';
        }
        this.cdr.detectChanges();
      }
    });
  }

  get completedCount(): number {
    if (!this.form) return 0;
    let count = 0;
    for (const f of this.featureSchema) {
      const val = this.form.get(f.name)?.value;
      if (val !== null && val !== undefined && val !== '' && this.form.get(f.name)?.valid) {
        count++;
      }
    }
    return count;
  }

  get riskPercentage(): number {
    if (!this.predictionResult || !this.predictionResult.probabilities) return 0;
    const p1 = this.predictionResult.probabilities[1];
    return Math.round(p1 * 1000) / 10;
  }

  get healthyPercentage(): number {
    if (!this.predictionResult || !this.predictionResult.probabilities) return 0;
    const p0 = this.predictionResult.probabilities[0];
    return Math.round(p0 * 1000) / 10;
  }

  get riskCategory(): 'Low' | 'Moderate' | 'High' {
    const risk = this.riskPercentage;
    if (risk < 30) return 'Low';
    if (risk < 60) return 'Moderate';
    return 'High';
  }

  get thresholdModeLabel(): string {
    if (this.threshold < 0.45) return 'High Sensitivity';
    if (this.threshold > 0.55) return 'High Specificity';
    return 'Balanced';
  }

  get stageEntries(): Array<{ label: string; pct: number }> {
    const probs = this.predictionResult?.stage_assessment?.probabilities;
    if (!probs) return [];
    return Object.entries(probs)
      .map(([label, p]) => ({ label, pct: Math.round(p * 1000) / 10 }))
      .sort((a, b) => b.pct - a.pct);
  }

  get maxAbsShap(): number {
    const list = this.predictionResult?.shap_contributions;
    if (!list || list.length === 0) return 1;
    const maxVal = Math.max(...list.map(s => Math.abs(s.shap_value)));
    return maxVal > 0 ? maxVal : 1;
  }

  shapBarWidth(shapValue: number): number {
    return Math.min(100, Math.round((Math.abs(shapValue) / this.maxAbsShap) * 100));
  }

  formatFeatureName(name: string): string {
    const match = this.featureSchema.find(f => f.name === name);
    return match ? match.label : name;
  }
}
