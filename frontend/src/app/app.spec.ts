import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render landing title and enter the screener', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.landing-title')?.textContent).toContain('Calibrated Diabetes Risk Screener');

    compiled.querySelector<HTMLButtonElement>('#launch-screener-btn')!.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.page-title')?.textContent).toContain('Calibrated Diabetes Risk Screener');
  });
  it('blocks invalid inputs and submits the selected threshold with a valid sample', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/health').flush({ status: 'ok' });
    app.loadSamplePatient();
    app.form.patchValue({ age: 999 });
    app.onSubmit();
    expect(app.errorMessage).toBeTruthy();
    http.expectNone('/api/predict');

    app.loadBorderlinePatient();
    app.threshold = 0.75;
    app.onSubmit();
    const request = http.expectOne('/api/predict');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.threshold).toBe(0.75);
    expect(Object.keys(request.request.body)).toHaveLength(29);
    request.flush({ prediction: 0, probabilities: [0.4612, 0.5388], threshold: 0.75 });
    expect(app.predictionResult?.prediction).toBe(0);
    expect(app.isLoading).toBe(false);
    http.verify();
  });
});
