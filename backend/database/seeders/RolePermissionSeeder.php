<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\Permission;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {

            $modules = [

                'dashboard' => [
                    'view',
                ],

                'customers' => [
                    'view',
                    'manage',
                ],

                'plans' => [
                    'view',
                    'manage',
                ],

                'subscriptions' => [
                    'view',
                    'manage',
                ],

                'invoices' => [
                    'view',
                    'manage',
                ],

                'payments' => [
                    'view',
                    'record',
                ],

                'radius' => [
                    'view',
                    'manage',
                ],

                'sessions' => [
                    'view',
                ],

                'tickets' => [
                    'view',
                    'manage',
                ],

                'inventory' => [
                    'view',
                    'manage',
                ],

                'revenueguard' => [
                    'view',
                    'manage',
                ],

                'reports' => [
                    'view',
                    'financial',
                ],

                'users' => [
                    'view',
                    'manage',
                ],

                'settings' => [
                    'view',
                    'manage',
                ],

                'audit' => [
                    'view',
                ],
            ];


            // Create the individual permissions.

            $permissionIds = [];

            foreach ($modules as $module => $actions) {

                foreach ($actions as $action) {

                    $slug = $module . '.' . $action;

                    $permission = Permission::updateOrCreate(
                        ['slug' => $slug],
                        [
                            'name' => ucwords(
                                $action . ' ' . $module
                            ),

                            'module' => $module,
                        ]
                    );

                    $permissionIds[$slug] = $permission->id;
                }
            }


            // Define the employee roles.

            $roles = [

                'super_admin' => [
                    'name' => 'Super Admin',

                    'description' =>
                        'Full system administration.',

                    'permissions' =>
                        array_keys($permissionIds),
                ],


                'manager' => [
                    'name' => 'Manager',

                    'description' =>
                        'Business operations and reporting.',

                    'permissions' => [
                        'dashboard.view',
                        'customers.view',
                        'customers.manage',
                        'plans.view',
                        'plans.manage',
                        'subscriptions.view',
                        'subscriptions.manage',
                        'invoices.view',
                        'payments.view',
                        'radius.view',
                        'sessions.view',
                        'tickets.view',
                        'tickets.manage',
                        'inventory.view',
                        'inventory.manage',
                        'reports.view',
                        'reports.financial',
                        'revenueguard.view',
                        'revenueguard.manage',
                    ],
                ],


                'accountant' => [
                    'name' => 'Accountant',

                    'description' =>
                        'Billing, payments and reconciliation.',

                    'permissions' => [
                        'dashboard.view',
                        'customers.view',
                        'plans.view',
                        'subscriptions.view',
                        'invoices.view',
                        'invoices.manage',
                        'payments.view',
                        'payments.record',
                        'reports.view',
                        'reports.financial',
                        'revenueguard.view',
                    ],
                ],


                'network_engineer' => [
                    'name' => 'Network Engineer',

                    'description' =>
                        'Network operations and RADIUS management.',

                    'permissions' => [
                        'dashboard.view',
                        'customers.view',
                        'plans.view',
                        'subscriptions.view',
                        'radius.view',
                        'radius.manage',
                        'sessions.view',
                        'inventory.view',
                        'inventory.manage',
                    ],
                ],


                'support_agent' => [
                    'name' => 'Support Agent',

                    'description' =>
                        'Customer support and ticket management.',

                    'permissions' => [
                        'dashboard.view',
                        'customers.view',
                        'plans.view',
                        'subscriptions.view',
                        'tickets.view',
                        'tickets.manage',
                    ],
                ],
            ];


            // Create roles and assign permissions.

            foreach ($roles as $slug => $definition) {

                $role = Role::updateOrCreate(
                    ['slug' => $slug],
                    [
                        'name' => $definition['name'],

                        'description' =>
                            $definition['description'],
                    ]
                );

                $ids = array_map(
                    fn ($permission) =>
                        $permissionIds[$permission],

                    $definition['permissions']
                );

                $role->permissions()->sync($ids);
            }

        });
    }
}