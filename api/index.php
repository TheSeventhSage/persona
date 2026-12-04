<?php
declare(strict_types=1);

// Locate server/ directory
$server_paths = [
    __DIR__ . '/../../server',
    __DIR__ . '/../server',
    __DIR__ . '/server',
];
$server_root = null;
foreach ($server_paths as $p) {
    if (is_dir($p) && file_exists("$p/bootstrap.php")) { $server_root = realpath($p); break; }
}
if (!$server_root) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Server misconfigured.']);
    exit;
}

require_once "$server_root/bootstrap.php";

// CORS for dev
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Auth-Token');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Cache-Control: no-store');
header('X-Request-Id: ' . REQUEST_ID);

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// Route
$route = $_GET['r'] ?? '';

// Rate limit by IP for general traffic
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
if (!in_array($route, ['register', 'login', 'health'], true)) {
    if (!rate_check("ip:$ip", (int)(CFG['rate_general'] ?? 60))) {
        json_err('Too many requests. Slow down.', 429);
    }
}

// Lazy settle for authenticated routes
function run_settle_if_needed(array &$user): void {
    static $done = false;
    if ($done) return;
    $done = true;
    require_once __DIR__ . '/../server/engine/settle.php';
    settle($user);
}

match($route) {
    // Auth
    'register' => (function() use ($server_root) {
        require_once "$server_root/handlers/auth.php";
        handle_register();
    })(),
    'login' => (function() use ($server_root) {
        require_once "$server_root/handlers/auth.php";
        handle_login();
    })(),
    'logout' => (function() use ($server_root) {
        require_once "$server_root/handlers/auth.php";
        handle_logout();
    })(),
    'pledge' => (function() use ($server_root) {
        require_once "$server_root/handlers/auth.php";
        handle_pledge();
    })(),

    // State
    'state' => (function() use ($server_root) {
        require_once "$server_root/catalog.php";
        require_once "$server_root/handlers/state.php";
        handle_state();
    })(),
    'history' => (function() use ($server_root) {
        require_once "$server_root/handlers/state.php";
        handle_history();
    })(),

    // Intake
    'intake' => (function() use ($server_root) {
        require_once "$server_root/handlers/intake.php";
        handle_intake();
    })(),

    // Intention
    'intention' => (function() use ($server_root) {
        require_once "$server_root/handlers/intention.php";
        handle_intention();
    })(),

    // Check-in
    'checkin' => (function() use ($server_root) {
        require_once "$server_root/handlers/checkin.php";
        handle_checkin();
    })(),
    'excuse' => (function() use ($server_root) {
        require_once "$server_root/handlers/checkin.php";
        handle_excuse();
    })(),
    'close-day' => (function() use ($server_root) {
        require_once "$server_root/handlers/checkin.php";
        handle_close_day();
    })(),

    // Focus timer
    'focus-start' => (function() use ($server_root) {
        require_once "$server_root/handlers/focus.php";
        handle_focus_start();
    })(),
    'focus-end' => (function() use ($server_root) {
        require_once "$server_root/handlers/focus.php";
        handle_focus_end();
    })(),

    // Assessment
    'assessment-accept' => (function() use ($server_root) {
        require_once "$server_root/handlers/assessment.php";
        handle_assessment_accept();
    })(),
    'protocol-accept' => (function() use ($server_root) {
        require_once "$server_root/handlers/assessment.php";
        handle_protocol_accept();
    })(),

    // Theme
    'theme' => (function() use ($server_root) {
        require_once "$server_root/handlers/theme.php";
        handle_theme();
    })(),

    // Push
    'push-subscribe' => (function() use ($server_root) {
        require_once "$server_root/handlers/push.php";
        handle_push_subscribe();
    })(),
    'push-unsubscribe' => (function() use ($server_root) {
        require_once "$server_root/handlers/push.php";
        handle_push_unsubscribe();
    })(),
    'push-test' => (function() use ($server_root) {
        require_once "$server_root/handlers/push.php";
        handle_push_test();
    })(),
    'vapid-public-key' => (function() use ($server_root) {
        require_once "$server_root/handlers/push.php";
        handle_vapid_public_key();
    })(),

    // Gate and main plan
    'role-models' => (function() use ($server_root) {
        require_once "$server_root/handlers/gate.php";
        handle_role_models();
    })(),
    'price' => (function() use ($server_root) {
        require_once "$server_root/handlers/gate.php";
        handle_price();
    })(),
    'commit' => (function() use ($server_root) {
        require_once "$server_root/handlers/gate.php";
        handle_commit();
    })(),

    // Tasks
    'task-add' => (function() use ($server_root) {
        require_once "$server_root/handlers/tasks.php";
        handle_task_add();
    })(),
    'task-remove' => (function() use ($server_root) {
        require_once "$server_root/handlers/tasks.php";
        handle_task_remove();
    })(),

    // Reviews and phases
    'review-decide' => (function() use ($server_root) {
        require_once "$server_root/handlers/review.php";
        handle_review_decide();
    })(),
    'phase-review' => (function() use ($server_root) {
        require_once "$server_root/handlers/review.php";
        handle_phase_review();
    })(),

    // Agent
    'agent-send' => (function() use ($server_root) {
        require_once "$server_root/handlers/agent.php";
        handle_agent_send();
    })(),
    'agent-history' => (function() use ($server_root) {
        require_once "$server_root/handlers/agent.php";
        handle_agent_history();
    })(),
    'proposal-decide' => (function() use ($server_root) {
        require_once "$server_root/handlers/agent.php";
        handle_proposal_decide();
    })(),

    // Demo
    'demo-seed' => (function() use ($server_root) {
        require_once "$server_root/handlers/demo.php";
        handle_demo_seed();
    })(),
    'demo-next-day' => (function() use ($server_root) {
        require_once "$server_root/handlers/demo.php";
        handle_demo_next_day();
    })(),

    // Health
    'health' => (function() {
        $db_ok = false;
        $queue_age = null;
        try {
            db_read()->query('SELECT 1');
            $db_ok = true;
            $old = db_read()->query("SELECT TIMESTAMPDIFF(MINUTE, MIN(run_at), UTC_TIMESTAMP()) FROM jobs WHERE attempts < 5")->fetchColumn();
            $queue_age = $old !== false ? (int)$old : 0;
        } catch (Throwable $e) {}
        $status = $db_ok ? 200 : 503;
        json_out(['ok' => $db_ok, 'queue_age_minutes' => $queue_age], $status);
    })(),

    default => json_err("Unknown route: $route", 404),
};
