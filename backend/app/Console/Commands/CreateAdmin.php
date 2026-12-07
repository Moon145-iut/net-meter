<?php

namespace App\Console\Commands;

use App\Models\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class CreateAdmin extends Command
{
    protected $signature = 'netops:create-admin {email}';

    protected $description =
        'Create a NetOps ERP super administrator';

    public function handle(): int
    {
        $email = strtolower(trim(
            $this->argument('email')
        ));

        if (
            !filter_var($email, FILTER_VALIDATE_EMAIL)
            || strlen($email) > 255
        ) {
            $this->error('Invalid email address.');

            return self::FAILURE;
        }

        if (User::where('email', $email)->exists()) {
            $this->error('A user with this email already exists.');

            return self::FAILURE;
        }

        $role = Role::where(
            'slug',
            'super_admin'
        )->first();

        if (!$role) {
            $this->error('Super Admin role does not exist.');

            return self::FAILURE;
        }

        $name = trim((string) $this->ask(
            'Administrator name',
            'NetOps Administrator'
        ));

        if ($name === '' || mb_strlen($name) > 255) {
            $this->error('Invalid administrator name.');

            return self::FAILURE;
        }

        $password = $this->secret(
            'Enter administrator password'
        );

        $confirmation = $this->secret(
            'Confirm administrator password'
        );

        if (
            !$password
            || strlen($password) < 12
            || strlen($password) > 72
        ) {
            $this->error(
                'Password must contain 12 to 72 bytes.'
            );

            return self::FAILURE;
        }

        if ($password !== $confirmation) {
            $this->error('Passwords do not match.');

            return self::FAILURE;
        }

        DB::transaction(function () use (
            $name,
            $email,
            $password,
            $role
        ) {

            $user = User::create([
                'name' => $name,
                'email' => $email,
                'password' => Hash::make($password),
            ]);

            $user->roles()->attach($role->id);

        });

        $this->info(
            'Super administrator created successfully.'
        );

        $this->line('Email: ' . $email);
        $this->line('Role: super_admin');

        return self::SUCCESS;
    }
}