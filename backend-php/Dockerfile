# syntax=docker/dockerfile:1
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress --no-scripts \
    --ignore-platform-req=ext-curl --ignore-platform-req=ext-pdo_sqlite

FROM php:8.4-apache
# The official image already compiles in curl and pdo_sqlite; only Apache modules are needed.
RUN a2enmod rewrite headers

ENV APACHE_DOCUMENT_ROOT=/var/www/html/public \
    DB_PATH=/var/lib/screener/screenings.sqlite \
    ML_URL=http://ml:5000
RUN sed -ri 's#/var/www/html#${APACHE_DOCUMENT_ROOT}#g' /etc/apache2/sites-available/*.conf /etc/apache2/apache2.conf /etc/apache2/conf-available/*.conf \
    && printf '<Directory ${APACHE_DOCUMENT_ROOT}>\n  AllowOverride None\n  FallbackResource /index.php\n</Directory>\n' > /etc/apache2/conf-available/screener.conf \
    && a2enconf screener \
    && mkdir -p /var/lib/screener && chown www-data:www-data /var/lib/screener

WORKDIR /var/www/html
COPY src ./src
COPY public ./public
COPY --from=vendor /app/vendor ./vendor
RUN chown -R root:root /var/www/html

VOLUME /var/lib/screener
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD php -r 'exit(@file_get_contents("http://127.0.0.1/api/health") === false ? 1 : 0);'
