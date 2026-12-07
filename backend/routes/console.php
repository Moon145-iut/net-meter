<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// NetOps ERP automatic recurring billing.

$billingCommand = config(
    'netops.billing.automatic_enabled',
    false
)
    ? 'netops:billing --commit --all'
    : 'netops:billing';

Schedule::command($billingCommand)
    ->dailyAt(
        config('netops.billing.schedule_time', '02:00')
    )
    ->timezone(
        config('netops.billing.timezone', 'Asia/Dhaka')
    )
    ->withoutOverlapping()
    ->appendOutputTo(
        storage_path('logs/netops-billing.log')
    );
