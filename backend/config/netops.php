<?php

return [

    'billing' => [

        'automatic_enabled' => env(
            'NETOPS_AUTO_BILLING',
            false
        ),

        'schedule_time' => '02:00',

        'timezone' => 'Asia/Dhaka',

    ],

    'radius' => [
        'lifecycle_enabled' => env(
            'NETOPS_RADIUS_LIFECYCLE',
            false
        ),
    ],

];
