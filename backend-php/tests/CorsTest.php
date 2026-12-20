<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;
use Screener\Cors;

final class CorsTest extends TestCase
{
    public function testAllowedOriginGetsCredentialedHeaders(): void
    {
        $cors = Cors::fromEnv('http://localhost:4200, http://54.252.44.38');
        $h = $cors->headers('http://localhost:4200', false);
        $this->assertSame('http://localhost:4200', $h['Access-Control-Allow-Origin']);
        $this->assertSame('true', $h['Access-Control-Allow-Credentials']);
        $this->assertSame('Origin', $h['Vary']);
        $this->assertArrayNotHasKey('Access-Control-Allow-Methods', $h);
    }

    public function testPreflightListsMethodsAndRequiredHeaders(): void
    {
        $h = Cors::fromEnv('http://localhost:4200')->headers('http://localhost:4200', true);
        $this->assertSame('GET, POST, OPTIONS', $h['Access-Control-Allow-Methods']);
        $this->assertStringContainsString('X-Requested-With', $h['Access-Control-Allow-Headers']);
        $this->assertStringContainsString('Content-Type', $h['Access-Control-Allow-Headers']);
    }

    public function testUnlistedOriginAndSameOriginGetNothing(): void
    {
        $cors = Cors::fromEnv('http://localhost:4200');
        $this->assertSame([], $cors->headers('https://evil.example', true));
        $this->assertSame([], $cors->headers('', false));
        $this->assertFalse($cors->isAllowed('http://localhost:4200.evil.example'));
    }

    public function testEmptyConfigurationAllowsNoCrossOriginCalls(): void
    {
        $this->assertSame([], Cors::fromEnv(false)->headers('http://localhost:4200', false));
        $this->assertSame([], Cors::fromEnv('')->headers('http://localhost:4200', true));
    }
}
