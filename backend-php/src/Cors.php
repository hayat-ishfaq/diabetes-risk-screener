<?php
declare(strict_types=1);

namespace Screener;

/** Cross-origin policy: only origins listed in ALLOWED_ORIGINS may call the API with credentials. */
final class Cors
{
    /** @param list<string> $allowed */
    public function __construct(private array $allowed)
    {
    }

    public static function fromEnv(string|false $value): self
    {
        $list = array_values(array_filter(array_map('trim', explode(',', (string)$value)), static fn (string $o): bool => $o !== ''));
        return new self($list);
    }

    public function isAllowed(string $origin): bool
    {
        return $origin !== '' && in_array($origin, $this->allowed, true);
    }

    /**
     * Response headers for a request. Empty for same-origin requests and for origins that are not allowed.
     *
     * @return array<string,string>
     */
    public function headers(string $origin, bool $preflight): array
    {
        if (!$this->isAllowed($origin)) {
            return [];
        }
        $headers = [
            'Access-Control-Allow-Origin' => $origin,
            'Access-Control-Allow-Credentials' => 'true',
            'Vary' => 'Origin',
        ];
        if ($preflight) {
            $headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
            $headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Requested-With';
            $headers['Access-Control-Max-Age'] = '600';
        }
        return $headers;
    }
}
