<?php

namespace Database\Seeders;

use App\Models\InternetPlan;
use Illuminate\Database\Seeder;

class InternetPlanSeeder extends Seeder
{
    public function run(): void
    {
        $plans = [
            [
                'code' => 'PLAN-BASIC',
                'name' => 'Basic',
                'description' => 'Entry-level residential internet package.',
                'download_mbps' => 10,
                'upload_mbps' => 5,
                'monthly_fee' => 500,
                'installation_fee' => 300,
                'currency' => 'BDT',
                'radius_group' => 'NETOPS_BASIC',
                'is_active' => true,
            ],
            [
                'code' => 'PLAN-STANDARD',
                'name' => 'Standard',
                'description' => 'Everyday residential internet package.',
                'download_mbps' => 20,
                'upload_mbps' => 10,
                'monthly_fee' => 800,
                'installation_fee' => 400,
                'currency' => 'BDT',
                'radius_group' => 'NETOPS_STANDARD',
                'is_active' => true,
            ],
            [
                'code' => 'PLAN-PREMIUM',
                'name' => 'Premium',
                'description' => 'High-speed residential internet package.',
                'download_mbps' => 50,
                'upload_mbps' => 25,
                'monthly_fee' => 1200,
                'installation_fee' => 500,
                'currency' => 'BDT',
                'radius_group' => 'NETOPS_PREMIUM',
                'is_active' => true,
            ],
            [
                'code' => 'PLAN-BUSINESS',
                'name' => 'Business',
                'description' => 'High-capacity business internet package.',
                'download_mbps' => 100,
                'upload_mbps' => 50,
                'monthly_fee' => 2500,
                'installation_fee' => 1000,
                'currency' => 'BDT',
                'radius_group' => 'NETOPS_BUSINESS',
                'is_active' => true,
            ],
        ];

        foreach ($plans as $plan) {
            InternetPlan::firstOrCreate(
                ['code' => $plan['code']],
                $plan
            );
        }
    }
}