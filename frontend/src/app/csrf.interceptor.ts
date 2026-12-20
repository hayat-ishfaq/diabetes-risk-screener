import { HttpInterceptorFn } from '@angular/common/http';

/** The PHP API rejects state-changing requests that lack this header (CSRF defence). */
export const csrfInterceptor: HttpInterceptorFn = (req, next) =>
  req.url.startsWith('/api/') && req.method !== 'GET'
    ? next(req.clone({ setHeaders: { 'X-Requested-With': 'Screener' } }))
    : next(req);
