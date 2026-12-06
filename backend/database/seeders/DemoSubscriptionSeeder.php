<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\InternetPlan;
use App\Models\Subscription;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DemoSubscriptionSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {

            $plan = InternetPlan::where(
                'code',
                'PLAN-PREMIUM'
            )->firstOrFail();

            $customer = Customer::firstOrCreate(
                [
                    'customer_code' => 'CUST-000001',
                ],
                [
                    'full_name' => 'Demo Customer',
                    'email' => 'demo@example.com',
                    'phone' => '01000000000',
                    'address' => 'Demo Service Address',
                    'area' => 'Demo Area',
                    'city' => 'Dhaka',
                    'status' => 'active',
                    'notes' => 'Synthetic portfolio test customer.',
                ]
            );

            Subscription::firstOrCreate(
                [
                    'subscription_code' => 'SUB-000001',
                ],
                [
                    'customer_id' => $customer->id,
                    'internet_plan_id' => $plan->id,
                    'radius_username' => 'netops_test001',
                    'radius_group' => $plan->radius_group,
                    'agreed_monthly_fee' => $plan->monthly_fee,
                    'installation_fee' => $plan->installation_fee,
                    'currency' => $plan->currency,
                    'billing_cycle' => 'monthly',
                    'start_date' => now()->toDateString(),
                    'status' => 'pending',
                    'provisioning_status' => 'pending',
                    'service_address' => $customer->address,
                    'notes' => 'Demonstration subscription.',
                ]
            );

        });
    }
}