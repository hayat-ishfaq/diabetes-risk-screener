<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;
use Screener\Api;
use Screener\ApiError;

final class ApiTest extends TestCase
{
    private Api $api;
    private PDO $db;
    private array $session = [];
    private array $fixture;
    private const USER = ['email' => 'test@example.org', 'name' => 'Demo', 'password' => 'test-only-value'];

    protected function setUp(): void
    {
        $this->db = new PDO('sqlite::memory:');
        $this->fixture = json_decode(file_get_contents(__DIR__.'/../../docs/evidence/baseline/prediction.json'), true);
        $this->api = new Api($this->db, fn($input) => $this->fixture[$input === null ? 'health' : 'expected']);
    }

    private function call(string $route, array $body = []): array
    {
        return $this->api->handle($route, $body, $this->session);
    }

    private function denied(int $status, string $route, array $body = []): void
    {
        try {
            $this->call($route, $body);
            self::fail("Expected status $status");
        } catch (ApiError $e) {
            self::assertSame($status, $e->getCode());
        }
    }

    public function testAccountLifecycle(): void
    {
        $this->denied(401, 'POST /login', self::USER);
        $user = $this->call('POST /register', self::USER);
        self::assertArrayNotHasKey('password_hash', $user);
        $hash = $this->db->query('SELECT password_hash FROM users')->fetchColumn();
        self::assertTrue(password_verify(self::USER['password'], $hash));
        $this->denied(409, 'POST /register', self::USER);
        $this->call('POST /logout');
        $this->denied(401, 'GET /session');
        $this->denied(401, 'POST /login', ['password' => 'wrong-value'] + self::USER);
        self::assertSame($user, $this->call('POST /login', self::USER));
        self::assertSame($user, $this->call('GET /session'));
    }

    public function testPrivateHistory(): void
    {
        self::assertSame(28, $this->call('GET /health')['feature_count']);
        $this->denied(401, 'POST /predict', $this->fixture['input']);
        $this->call('POST /register', self::USER);
        $result = $this->call('POST /predict', $this->fixture['input']);
        $route = 'GET /screenings/'.$result['id'];
        self::assertSame($this->fixture['expected'], $this->call($route)['result']);
        self::assertSame($this->fixture['input'], $this->call($route)['inputs']);
        self::assertCount(1, $this->call('GET /screenings'));
        $this->call('POST /logout');
        $this->call('POST /register', ['email' => 'other@example.org'] + self::USER);
        self::assertSame([], $this->call('GET /screenings'));
        $this->denied(404, $route);
    }

    public function testInvalidFeaturesAndThreshold(): void
    {
        $this->call('POST /register', self::USER);
        $this->denied(400, 'POST /predict', []);
        foreach ([['extra'=>1], ['threshold'=>1], ['age'=>999], ['gender'=>'invalid'], ['age'=>'20']] as $bad) {
            $this->denied(400, 'POST /predict', $bad + $this->fixture['input']);
        }
        self::assertSame([], $this->call('GET /screenings'));
    }

    public function testInconsistentModelDecisionIsRejected(): void
    {
        $this->call('POST /register', self::USER);
        // Simulate an upstream response whose decision disagrees with its probability.
        $this->fixture['expected']['prediction'] = 1;
        $this->denied(502, 'POST /predict', $this->fixture['input']);
        self::assertSame([], $this->call('GET /screenings'));
    }

    public function testModelFailureDoesNotSave(): void
    {
        $this->call('POST /register', self::USER);
        $this->api = new Api($this->db, fn($input) => $input === null ? $this->fixture['health'] : []);
        $this->denied(502, 'POST /predict', $this->fixture['input']);
        self::assertSame([], $this->call('GET /screenings'));
    }
}
