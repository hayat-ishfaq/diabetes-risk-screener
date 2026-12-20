<?php
declare(strict_types=1);

namespace Screener;

final class Model
{
    public function __construct(private string $url) {}

    /** @param array<string,mixed>|null $input
     *  @return array<string,mixed>
     */
    public function __invoke(?array $input): array
    {
        $ch = curl_init(rtrim($this->url, '/') . ($input === null ? '/health' : '/predict'));
        if (!$ch) {
            throw new ApiError(503, 'Model unavailable');
        }
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 3,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        ]);
        if ($input !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($input, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION));
        }
        $raw = curl_exec($ch);
        $data = is_string($raw) ? json_decode($raw, true) : null;
        if (!is_array($data) || curl_getinfo($ch, CURLINFO_RESPONSE_CODE) !== 200) {
            throw new ApiError(502, 'Model request failed');
        }
        return $data;
    }
}
