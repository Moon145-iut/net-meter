<?php

namespace App\Services\Radius;

use Illuminate\Support\Facades\DB;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class RadiusAccountService
{
    public function getAccounts(
        ?string $search = null,
        int $perPage = 15
    ): LengthAwarePaginator {

        $connection = DB::connection('radius');

        // Retrieve unique subscriber usernames.
        $query = $connection
            ->table('radcheck')
            ->select('username')
            ->groupBy('username');

        // Apply optional username search.
        if ($search !== null && $search !== '') {
            $query->where(
                'username',
                'like',
                '%' . $search . '%'
            );
        }

        // Paginate subscriber records.
        $accounts = $query
            ->orderBy('username')
            ->paginate($perPage);

        // Retrieve usernames from the current page.
        $usernames = $accounts
            ->getCollection()
            ->pluck('username')
            ->all();

        // Retrieve group assignments in one query.
        $groups = $connection
            ->table('radusergroup')
            ->select(
                'username',
                'groupname',
                'priority'
            )
            ->whereIn('username', $usernames)
            ->orderBy('priority')
            ->orderBy('groupname')
            ->get()
            ->groupBy('username');

        // Transform records into safe API responses.
        $accounts->getCollection()->transform(
            function ($account) use ($groups) {

                $memberships = $groups->get(
                    $account->username,
                    collect()
                );

                return [
                    'username' => $account->username,

                    'primary_group' => $memberships
                        ->first()?->groupname,

                    'groups' => $memberships
                        ->pluck('groupname')
                        ->unique()
                        ->values()
                        ->all(),

                    'has_package' => $memberships
                        ->isNotEmpty(),
                ];
            }
        );

        return $accounts->withQueryString();
    }
}