<?php

namespace App\Services;

use App\Models\Subscription;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RadiusProvisioningService
{
    private const CHECK = 'netops_radius.radcheck';
    private const GROUP = 'netops_radius.radusergroup';
    private const REPLY = 'netops_radius.radreply';
    private const GROUP_CHECK = 'netops_radius.radgroupcheck';
    private const GROUP_REPLY = 'netops_radius.radgroupreply';

    public function provision(
        Subscription $subscription,
        string $password
    ): void {
        $username = $subscription->radius_username;
        $group = $subscription->radius_group;

        $this->validateIdentity($subscription);
        $this->validateGroup($group);
        $this->assertUnused($username);

        DB::table(self::CHECK)->insert([
            'username' => $username,
            'attribute' => 'Cleartext-Password',
            'op' => ':=',
            'value' => $password,
        ]);

        $this->assignGroup($username, $group);
        $this->assertState($subscription, false);
    }

    public function suspend(
        Subscription $subscription
    ): void {
        $this->assertState($subscription, false);

        $username = $subscription->radius_username;

        DB::table(self::GROUP)
            ->where('username', $username)
            ->where('groupname', $subscription->radius_group)
            ->delete();

        $this->insertReject($username);
        $this->assertState($subscription, true);
    }

    public function reactivate(
        Subscription $subscription
    ): void {
        $this->assertState($subscription, true);
        $this->validateGroup($subscription->radius_group);

        $username = $subscription->radius_username;

        DB::table(self::CHECK)
            ->where('username', $username)
            ->where('attribute', 'Auth-Type')
            ->where('op', ':=')
            ->where('value', 'Reject')
            ->delete();

        $this->assignGroup(
            $username,
            $subscription->radius_group
        );

        $this->assertState($subscription, false);
    }

    public function terminate(
        Subscription $subscription
    ): void {
        $suspended = $subscription->status === 'suspended';

        $this->assertState(
            $subscription,
            $suspended
        );

        $username = $subscription->radius_username;

        if (!$suspended) {
            $this->insertReject($username);
        }

        DB::table(self::CHECK)
            ->where('username', $username)
            ->where('attribute', 'Cleartext-Password')
            ->delete();

        DB::table(self::GROUP)
            ->where('username', $username)
            ->where('groupname', $subscription->radius_group)
            ->delete();

        $remaining = DB::table(self::CHECK)
            ->where('username', $username)
            ->get(['attribute', 'op', 'value']);

        if (
            $remaining->count() !== 1
            || $remaining[0]->attribute !== 'Auth-Type'
            || $remaining[0]->op !== ':='
            || $remaining[0]->value !== 'Reject'
            || DB::table(self::GROUP)
                ->where('username', $username)
                ->exists()
        ) {
            $this->fail('RADIUS termination verification failed.');
        }
    }

    public function assertUnused(string $username): void
    {
        $checks = DB::table(self::CHECK)
            ->where('username', $username)
            ->lockForUpdate()
            ->get(['id']);

        $groups = DB::table(self::GROUP)
            ->where('username', $username)
            ->lockForUpdate()
            ->get(['username']);

        $hasReplies = DB::table(self::REPLY)
            ->where('username', $username)
            ->exists();

        if (
            $checks->isNotEmpty()
            || $groups->isNotEmpty()
            || $hasReplies
        ) {
            $this->fail(
                'RADIUS username already exists. Manual reconciliation required.'
            );
        }
    }

    private function validateIdentity(
        Subscription $subscription
    ): void {
        if (!preg_match(
            '/^[A-Za-z0-9_.@-]{1,64}$/D',
            $subscription->radius_username
        )) {
            $this->fail('Invalid RADIUS username.');
        }

        if (blank($subscription->radius_group)) {
            $this->fail('RADIUS group is missing.');
        }
    }

    private function validateGroup(string $group): void
    {
        if (!DB::table(self::GROUP_REPLY)
            ->where('groupname', $group)
            ->exists()
        ) {
            $this->fail(
                'The configured RADIUS plan group does not exist.'
            );
        }

        $conflict = DB::table(self::GROUP_CHECK)
            ->where('groupname', $group)
            ->whereIn('attribute', [
                'Auth-Type',
                'Cleartext-Password',
                'Crypt-Password',
                'NT-Password',
            ])
            ->exists();

        if ($conflict) {
            $this->fail(
                'RADIUS group has conflicting authentication settings.'
            );
        }
    }

    private function assignGroup(
        string $username,
        string $group
    ): void {
        DB::table(self::GROUP)->insert([
            'username' => $username,
            'groupname' => $group,
            'priority' => 1,
        ]);
    }

    private function insertReject(string $username): void
    {
        DB::table(self::CHECK)->insert([
            'username' => $username,
            'attribute' => 'Auth-Type',
            'op' => ':=',
            'value' => 'Reject',
        ]);
    }

    private function assertState(
        Subscription $subscription,
        bool $suspended
    ): void {
        $username = $subscription->radius_username;

        $checks = DB::table(self::CHECK)
            ->where('username', $username)
            ->lockForUpdate()
            ->get(['attribute', 'op', 'value']);

        $groups = DB::table(self::GROUP)
            ->where('username', $username)
            ->lockForUpdate()
            ->get(['groupname', 'priority']);

        $passwords = $checks->filter(
            fn ($row) =>
                $row->attribute === 'Cleartext-Password'
                && $row->op === ':='
                && filled($row->value)
        );

        $rejects = $checks->filter(
            fn ($row) =>
                $row->attribute === 'Auth-Type'
                && $row->op === ':='
                && $row->value === 'Reject'
        );

        $validChecks =
            $passwords->count() === 1
            && $rejects->count() === ($suspended ? 1 : 0)
            && $checks->count() === ($suspended ? 2 : 1);

        $validGroups = $suspended
            ? $groups->isEmpty()
            : (
                $groups->count() === 1
                && $groups[0]->groupname === $subscription->radius_group
                && (int) $groups[0]->priority === 1
            );

        $unexpectedReplies = DB::table(self::REPLY)
            ->where('username', $username)
            ->exists();

        if (
            !$validChecks
            || !$validGroups
            || $unexpectedReplies
        ) {
            $this->fail(
                'Unexpected RADIUS account state. Manual reconciliation required.'
            );
        }
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages([
            'radius' => $message,
        ]);
    }
}
