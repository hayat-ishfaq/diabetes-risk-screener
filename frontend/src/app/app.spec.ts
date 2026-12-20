import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { csrfInterceptor } from './csrf.interceptor';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(withInterceptors([csrfInterceptor])), provideHttpClientTesting()],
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
  function start() {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/health').flush({ status: 'ok' });
    return { fixture, app, http };
  }

  function startSignedIn() {
    const ctx = start();
    ctx.http.expectOne('/api/session').flush({ id: 1, name: 'Demo', email: 'demo@example.org' });
    return ctx;
  }

  it('blocks invalid inputs and submits the selected threshold with a valid sample', () => {
    const { app, http } = startSignedIn();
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
    request.flush({ id: 7, prediction: 0, probabilities: [0.4612, 0.5388], threshold: 0.75 });
    expect(app.predictionResult?.prediction).toBe(0);
    expect(app.savedId).toBe(7);
    expect(app.isLoading).toBe(false);
    http.verify();
  });

  it('sends state-changing API calls with the CSRF header', () => {
    const { app, http } = start();
    http.expectOne('/api/session').flush({ error: 'Sign in required' }, { status: 401, statusText: 'Unauthorized' });
    app.setAuthMode('login');
    app.authForm.patchValue({ email: 'Demo@Example.org', password: 'password123' });
    app.onAuthSubmit();
    const login = http.expectOne('/api/login');
    expect(login.request.headers.get('X-Requested-With')).toBe('Screener');
    expect(login.request.body).toEqual({ email: 'demo@example.org', password: 'password123' });
    login.flush({ id: 1, name: 'Demo', email: 'demo@example.org' });
    expect(app.currentUser?.name).toBe('Demo');
    expect(app.activeView).toBe('screener');
    http.verify();
  });

  it('shows an error for wrong credentials and never signs in locally', () => {
    const { app, http } = start();
    http.expectOne('/api/session').flush({}, { status: 401, statusText: 'Unauthorized' });
    app.authForm.patchValue({ email: 'unknown@example.org', password: 'password123' });
    app.onAuthSubmit();
    http.expectOne('/api/login').flush({ error: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });
    expect(app.currentUser).toBeNull();
    expect(app.authError).toContain('Incorrect email or password');
    http.verify();
  });

  it('reports a duplicate registration', () => {
    const { app, http } = start();
    http.expectOne('/api/session').flush({}, { status: 401, statusText: 'Unauthorized' });
    app.setAuthMode('signup');
    app.authForm.patchValue({ name: 'Demo', email: 'demo@example.org', password: 'password123' });
    app.onAuthSubmit();
    http.expectOne('/api/register').flush({ error: 'Email already registered' }, { status: 409, statusText: 'Conflict' });
    expect(app.authError).toContain('already exists');
    expect(app.currentUser).toBeNull();
  });

  it('requires sign-in before running an assessment', () => {
    const { app, http } = start();
    http.expectOne('/api/session').flush({}, { status: 401, statusText: 'Unauthorized' });
    app.loadSamplePatient();
    app.onSubmit();
    http.expectNone('/api/predict');
    expect(app.activeView).toBe('auth');
    expect(app.authError).toContain('Sign in');
  });

  it('shows the API error and no save confirmation when prediction fails', () => {
    const { app, http } = startSignedIn();
    app.loadSamplePatient();
    app.onSubmit();
    http.expectOne('/api/predict').flush({ error: 'Model unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    expect(app.errorMessage).toContain('not saved');
    expect(app.savedId).toBeNull();
    expect(app.predictionResult).toBeNull();
  });

  it('lists saved screenings and opens one record', () => {
    const { app, http } = startSignedIn();
    app.setView('history');
    http.expectOne('/api/screenings').flush([{ id: 3, created_at: '2026-12-21 10:00:00', model_version: '2.0' }]);
    expect(app.history).toHaveLength(1);
    app.openScreening(3);
    http.expectOne('/api/screenings/3').flush({
      id: 3, created_at: '2026-12-21 10:00:00', model_version: '2.0', inputs: {},
      result: { prediction: 1, probabilities: [0.1, 0.9], threshold: 0.5, task: 't', disclaimer: 'd' },
    });
    expect(app.selectedScreening?.id).toBe(3);
    expect(app.screeningRisk(app.selectedScreening!)).toBe(90);
  });

  it('shows an empty history and handles an unknown record', () => {
    const { app, http } = startSignedIn();
    app.setView('history');
    http.expectOne('/api/screenings').flush([]);
    expect(app.history).toHaveLength(0);
    app.openScreening(99);
    http.expectOne('/api/screenings/99').flush({ error: 'Not found' }, { status: 404, statusText: 'Not Found' });
    expect(app.detailError).toContain('not found');
  });

  it('redirects to sign-in when history is requested while signed out', () => {
    const { app, http } = start();
    http.expectOne('/api/session').flush({}, { status: 401, statusText: 'Unauthorized' });
    app.setView('history');
    http.expectNone('/api/screenings');
    expect(app.activeView).toBe('auth');
  });

  it('clears signed-in state on logout', () => {
    const { app, http } = startSignedIn();
    app.logout();
    http.expectOne('/api/logout').flush({ ok: true });
    expect(app.currentUser).toBeNull();
  });
});
