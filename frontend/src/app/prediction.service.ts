import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PredictionRequest {
  [key: string]: string | number;
}

export interface CalibrationInfo {
  method: string;
  brier_score?: number | null;
  ece?: number | null;
}

export interface ShapContribution {
  feature: string;
  value: string | number | null;
  shap_value: number;
  direction: 'increases_risk' | 'decreases_risk';
}

export interface StageAssessment {
  predicted_stage: string;
  probabilities: Record<string, number>;
}

export interface PredictionResponse {
  id?: number;
  prediction: number;
  probabilities: [number, number] | number[];
  threshold?: number;
  task: string;
  calibration?: CalibrationInfo;
  shap_contributions?: ShapContribution[];
  stage_assessment?: StageAssessment | null;
  disclaimer: string;
}

export interface HealthResponse {
  status: string;
  feature_count: number;
  task: string;
  model_version: string;
  calibration_method?: string;
  brier_score?: number | null;
  ece?: number | null;
  supports_threshold?: boolean;
  supports_shap?: boolean;
  supports_multiclass?: boolean;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
}

export interface ScreeningSummary {
  id: number;
  created_at: string;
  model_version: string;
}

export interface ScreeningDetail extends ScreeningSummary {
  inputs: Record<string, string | number>;
  result: PredictionResponse;
}

@Injectable({
  providedIn: 'root'
})
export class PredictionService {
  private http = inject(HttpClient);
  private apiUrl = '/api';

  predict(payload: PredictionRequest): Observable<PredictionResponse> {
    return this.http.post<PredictionResponse>(`${this.apiUrl}/predict`, payload);
  }

  register(name: string, email: string, password: string): Observable<UserProfile> {
    return this.http.post<UserProfile>(`${this.apiUrl}/register`, { name, email, password });
  }

  login(email: string, password: string): Observable<UserProfile> {
    return this.http.post<UserProfile>(`${this.apiUrl}/login`, { email, password });
  }

  logout(): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>(`${this.apiUrl}/logout`, {});
  }

  getSession(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiUrl}/session`);
  }

  listScreenings(): Observable<ScreeningSummary[]> {
    return this.http.get<ScreeningSummary[]>(`${this.apiUrl}/screenings`);
  }

  getScreening(id: number): Observable<ScreeningDetail> {
    return this.http.get<ScreeningDetail>(`${this.apiUrl}/screenings/${id}`);
  }

  getHealth(): Observable<HealthResponse> {
    return this.http.get<HealthResponse>(`${this.apiUrl}/health`);
  }
}
