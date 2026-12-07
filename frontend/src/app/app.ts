import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PredictionService, PredictionResponse, HealthResponse } from './prediction.service';
import { FEATURE_SCHEMA, FEATURE_GROUPS, FeatureMetadata, SAMPLE_PATIENT_PAYLOAD } from './feature-schema';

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
  showLanding = true;
  threshold = 0.5;
  predictionResult: PredictionResponse | null = null;
  errorMessage: string | null = null;

  ngOnInit(): void {
    this.initForm();
    this.checkBackendHealth();
  }

  private initForm(): void {
    const groupConfig: Record<string, any> = {};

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

  enterScreener(): void {
    this.showLanding = false;
    this.cdr.detectChanges();
    setTimeout(() => {
      document.getElementById('diabetes-risk-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  openAbout(): void {
    this.showLanding = false;
    this.cdr.detectChanges();
    setTimeout(() => {
      document.getElementById('platform-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  returnToLanding(): void {
    this.showLanding = true;
    this.cdr.detectChanges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    this.errorMessage = null;
    this.cdr.detectChanges();
  }

  resetForm(): void {
    const defaults: Record<string, any> = {};
    for (const f of this.featureSchema) {
      defaults[f.name] = f.defaultValue;
    }
    this.form.reset(defaults);
    this.threshold = 0.5;
    this.selectedGroup = 'ALL';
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

    this.isLoading = true;
    this.errorMessage = null;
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
        } else if ([0, 404, 405, 502, 504].includes(err.status)) {
          this.backendOnline = false;
          this.errorMessage =
            'Clinical inference API is unreachable (received HTTP ' +
            err.status +
            '). Ensure Flask (backend/app.py) is running on http://127.0.0.1:5000 and open the UI at http://127.0.0.1:4200.';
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
