<?php

return [

    'enabled' => env(
        'NETOPS_REVENUEGUARD_ENABLED',
        false
    ),

    'url' => env(
        'NETOPS_REVENUEGUARD_URL',
        'http://127.0.0.1:8001'
    ),

    'token' => env(
        'NETOPS_REVENUEGUARD_TOKEN'
    ),

    'timeout' => 30,

    'max_records_per_dataset' => 10000,

];