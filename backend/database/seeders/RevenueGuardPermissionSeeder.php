<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RevenueGuardPermissionSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $view = Permission::updateOrCreate(
                ['slug' => 'revenueguard.view'],
                [
                    'name' => 'View RevenueGuard',
                    'module' => 'revenueguard',
                ]
            );
            $manage = Permission::updateOrCreate(
                ['slug' => 'revenueguard.manage'],
                [
                    'name' => 'Manage RevenueGuard',
                    'module' => 'revenueguard',
                ]
            );

            Role::where('slug', 'super_admin')
                ->firstOrFail()
                ->permissions()
                ->syncWithoutDetaching([$view->id, $manage->id]);

            Role::where('slug', 'manager')
                ->firstOrFail()
                ->permissions()
                ->syncWithoutDetaching([$view->id, $manage->id]);

            Role::where('slug', 'accountant')
                ->firstOrFail()
                ->permissions()
                ->syncWithoutDetaching([$view->id]);
        });
    }
}
