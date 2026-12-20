# PHP API

Use PHP 8.4 with PDO SQLite, cURL, mbstring, XML and Composer 2. From this directory run `composer install`, `composer analyse`, `composer test`, then `php -S 127.0.0.1:8000 -t public public/index.php`. This server is for local development only.

SQLite tables initialize at first request in `var/screenings.sqlite`. Set ALLOWED_ORIGINS (comma-separated, default none) to permit credentialed cross-origin calls; preflight requests from other origins receive 403 and no CORS headers. Set DB_PATH to override it, ML_URL for the internal inference origin (default http://127.0.0.1:5000), and COOKIE_SECURE=1 behind HTTPS. Use only synthetic examples.

Send JSON POST requests with `X-Requested-With: Screener` and retain the session cookie. Routes accept an optional /api prefix.

| Method and path | Action |
| --- | --- |
| GET /health | Query the ML service |
| POST /register | Send name, email and password (8–72 bytes) to create an account and sign in |
| POST /login | Sign in with email and password |
| GET /session | Read current profile |
| POST /logout | Send an empty object to end the session |
| POST /predict | Send the 28 fields in [the example](../ml-service/test_payload.json) with optional threshold. Returns a saved ID and prediction. |
| GET /screenings | List the signed-in user's submissions |
| GET /screenings/{id} | Read one owned record with inputs, model version and results |

The model API is stubbed in PHPUnit using the recorded baseline. PHP and Angular have independent build pipelines. Angular proxy integration is scheduled for Module 3.
