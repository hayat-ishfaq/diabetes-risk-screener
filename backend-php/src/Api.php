<?php
declare(strict_types=1);

namespace Screener;

use Closure;
use PDO;

final class Api
{
    /** @param Closure(?array<string,mixed>):array<string,mixed> $model */
    public function __construct(private PDO $db, private Closure $model)
    {
        $db->exec('PRAGMA foreign_keys=ON');
        if ((int)$db->query('PRAGMA user_version')->fetchColumn() >= 1) {
            return;
        }
        $db->beginTransaction();
        $db->exec('CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL, password_hash TEXT NOT NULL
        )');
        $db->exec('CREATE TABLE IF NOT EXISTS screenings (
            id INTEGER PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id),
            created_at TEXT DEFAULT CURRENT_TIMESTAMP, model_version TEXT NOT NULL,
            inputs TEXT NOT NULL, result TEXT NOT NULL
        )');
        $db->exec('CREATE INDEX IF NOT EXISTS by_owner ON screenings(owner, id)');
        $db->exec('PRAGMA user_version=1');
        $db->commit();
    }

    /** @param array<string,mixed> $body
     *  @param array<string,mixed> $session
     *  @return array<mixed>
     */
    public function handle(string $route, array $body, array &$session): array
    {
        if ($route === 'GET /health') {
            return ($this->model)(null);
        }
        if ($route === 'POST /register' || $route === 'POST /login') {
            return $this->authenticate($route, $body, $session);
        }
        if ($route === 'POST /logout') {
            $session = [];
            return ['ok' => true];
        }
        if (!isset($session['user']['id'])) {
            throw new ApiError(401, 'Sign in required');
        }
        $owner = $session['user']['id'];
        if ($route === 'GET /session') {
            return $session['user'];
        }
        if ($route === 'POST /predict') {
            self::validate($body);
            $health = ($this->model)(null);
            if (!isset($health['model_version']) || ($health['status'] ?? '') !== 'ok') {
                throw new ApiError(503, 'Model unavailable');
            }
            $result = ($this->model)($body);
            if (!isset($result['prediction'], $result['probabilities'][1], $result['threshold'],
                $result['stage_assessment']['predicted_stage'], $result['shap_contributions'])) {
                throw new ApiError(502, 'Incomplete model response');
            }
            $threshold = $body['threshold'] ?? 0.5;
            $probs = $result['probabilities'];
            if (!is_array($probs) || !array_is_list($probs) || count($probs) !== 2
                || !self::probability($probs[0]) || !self::probability($probs[1])
                || abs($probs[0] + $probs[1] - 1.0) > 1e-6
                || $result['threshold'] !== $threshold
                || $result['prediction'] !== (int)($probs[1] >= $threshold)) {
                throw new ApiError(502, 'Inconsistent model response');
            }
            $q = $this->db->prepare('INSERT INTO screenings(owner, model_version, inputs, result) VALUES (?,?,?,?)');
            $q->execute([$owner, $health['model_version'], json_encode($body, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION),
                json_encode($result, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION)]);
            return ['id' => (int)$this->db->lastInsertId()] + $result;
        }
        if ($route === 'GET /screenings') {
            $q = $this->db->prepare('SELECT id, created_at, model_version FROM screenings WHERE owner=? ORDER BY id DESC');
            $q->execute([$owner]);
            return $q->fetchAll(PDO::FETCH_ASSOC);
        }
        if (preg_match('#^GET /screenings/([1-9][0-9]*)$#D', $route, $matches)) {
            $q = $this->db->prepare('SELECT id, created_at, model_version, inputs, result FROM screenings WHERE id=? AND owner=?');
            $q->execute([$matches[1], $owner]);
            $row = $q->fetch(PDO::FETCH_ASSOC);
            if ($row) {
                foreach (['inputs', 'result'] as $key) {
                    $row[$key] = json_decode($row[$key], true, flags: JSON_THROW_ON_ERROR);
                }
                return $row;
            }
        }
        throw new ApiError(404, 'Not found');
    }

    /** @param array<string,mixed> $body
     *  @param array<string,mixed> $session
     *  @return array<string,mixed>
     */
    private function authenticate(string $route, array $body, array &$session): array
    {
        $email = is_string($body['email'] ?? null) ? strtolower(trim($body['email'])) : '';
        $password = $body['password'] ?? null;
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !is_string($password)
            || strlen($password) < 8 || strlen($password) > 72 || str_contains($password, "\0")) {
            throw new ApiError(400, 'Provide a valid email and a password of 8 to 72 bytes');
        }
        if ($route === 'POST /register') {
            $name = is_string($body['name'] ?? null) ? trim($body['name']) : '';
            if ($name === '' || strlen($name) > 120) {
                throw new ApiError(400, 'Provide a name');
            }
            $q = $this->db->prepare('INSERT INTO users(email,name,password_hash) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING');
            $q->execute([$email, $name, password_hash($password, PASSWORD_DEFAULT)]);
            if (!$q->rowCount()) {
                throw new ApiError(409, 'Email already registered');
            }
        }
        $q = $this->db->prepare('SELECT id,name,email,password_hash FROM users WHERE email=?');
        $q->execute([$email]);
        $user = $q->fetch(PDO::FETCH_ASSOC);
        if (!$user || !password_verify($password, $user['password_hash'])) {
            throw new ApiError(401, 'Invalid credentials');
        }
        unset($user['password_hash']);
        $session['user'] = $user;
        return $user;
    }

    private static function probability(mixed $value): bool
    {
        return (is_int($value) || is_float($value)) && $value >= 0 && $value <= 1;
    }

    /** @param array<string,mixed> $body */
    private static function validate(array $body): void
    {
        $schema = json_decode((string)file_get_contents(__DIR__.'/features.json'), true, flags: JSON_THROW_ON_ERROR);
        if (array_diff_key($body, $schema, ['threshold' => 0])) {
            throw new ApiError(400, 'Unknown feature');
        }
        foreach ($schema as $key => $rule) {
            $v = $body[$key] ?? null;
            $ok = isset($rule['options']) ? in_array($v, $rule['options'], true)
                : ((is_int($v) || is_float($v)) && $v >= $rule['min'] && $v <= $rule['max']);
            if (!$ok) {
                throw new ApiError(400, "Missing or invalid $key");
            }
        }
        if (array_key_exists('threshold', $body)) {
            $t = $body['threshold'];
            if (!is_float($t) || $t <= 0 || $t >= 1) {
                throw new ApiError(400, 'Threshold must be between 0 and 1');
            }
        }
    }
}
