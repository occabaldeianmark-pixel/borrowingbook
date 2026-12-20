<?php
require __DIR__ . '/auth.php';

$user = require_login();
unset($user['account_status']);
json_out(['success' => true, 'user' => $user]);
