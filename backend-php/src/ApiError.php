<?php
declare(strict_types=1);

namespace Screener;

final class ApiError extends \RuntimeException
{
    public function __construct(int $status, string $message)
    {
        parent::__construct($message, $status);
    }
}
