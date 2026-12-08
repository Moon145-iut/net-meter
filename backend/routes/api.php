<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\InternetPlanController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\InvoicePreviewController;
use App\Http\Controllers\Api\InvoiceGenerationController;
use App\Http\Controllers\Api\InvoiceBalanceController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PaymentPreviewController;
use App\Http\Controllers\Api\EligiblePaymentController;
use App\Http\Controllers\Api\PaymentRecordingController;
use App\Http\Controllers\Api\PaymentReceiptController;
use App\Http\Controllers\Api\SubscriptionActivationController;
use App\Http\Controllers\Api\SubscriptionLifecycleController;
use App\Http\Controllers\Api\BillingOverviewController;
use App\Http\Controllers\Api\SupportTicketController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\RevenueGuardController;

Route::get('/health', [HealthController::class, 'index']);

Route::get(
    '/radius/health',
    [\App\Http\Controllers\Api\RadiusHealthController::class, 'index']
);
Route::get(
    '/radius/accounts',
    [\App\Http\Controllers\Api\RadiusAccountController::class, 'index']
);
Route::get(
    '/radius/groups',
    [\App\Http\Controllers\Api\RadiusGroupController::class, 'index']
);
Route::get(
    '/radius/sessions',
    [\App\Http\Controllers\Api\RadiusSessionController::class, 'index']
);

Route::get(
    '/radius/sessions/active',
    [\App\Http\Controllers\Api\RadiusSessionController::class, 'active']
);

Route::get(
    '/radius/statistics',
    [\App\Http\Controllers\Api\RadiusSessionController::class, 'statistics']
);
Route::middleware('auth:sanctum')
    ->get('/user', function (Request $request) {
        return $request->user();
    });

Route::middleware('auth:sanctum')
    ->prefix('customers')
    ->group(function () {

        Route::get(
            '/',
            [CustomerController::class, 'index']
        )->middleware('permission:customers.view');

        Route::get(
            '/{customer}',
            [CustomerController::class, 'show']
        )->middleware('permission:customers.view');

        Route::post(
            '/',
            [CustomerController::class, 'store']
        )->middleware('permission:customers.manage');

        Route::patch(
            '/{customer}',
            [CustomerController::class, 'update']
        )->middleware('permission:customers.manage');

        Route::delete(
            '/{customer}',
            [CustomerController::class, 'destroy']
        )->middleware('permission:customers.manage');

    });

Route::middleware('auth:sanctum')
    ->prefix('internet-plans')
    ->group(function () {

        Route::get(
            '/',
            [InternetPlanController::class, 'index']
        )->middleware('permission:plans.view');

        Route::get(
            '/{internetPlan}',
            [InternetPlanController::class, 'show']
        )->middleware('permission:plans.view');

        Route::patch(
            '/{internetPlan}',
            [InternetPlanController::class, 'update']
        )->middleware('permission:plans.manage');

    });

    Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/auth/me',
        [\App\Http\Controllers\Api\AuthController::class, 'me']
    );


    Route::prefix('radius')->group(function () {

        Route::get(
            '/health',
            [\App\Http\Controllers\Api\RadiusHealthController::class, 'index']
        )->middleware('permission:radius.view');


        Route::get(
            '/accounts',
            [\App\Http\Controllers\Api\RadiusAccountController::class, 'index']
        )->middleware('permission:radius.view');


        Route::get(
            '/groups',
            [\App\Http\Controllers\Api\RadiusGroupController::class, 'index']
        )->middleware('permission:plans.view');


        Route::get(
            '/sessions',
            [\App\Http\Controllers\Api\RadiusSessionController::class, 'index']
        )->middleware('permission:sessions.view');


        Route::get(
            '/sessions/active',
            [\App\Http\Controllers\Api\RadiusSessionController::class, 'active']
        )->middleware('permission:sessions.view');


        Route::get(
            '/statistics',
            [\App\Http\Controllers\Api\RadiusSessionController::class, 'statistics']
        )->middleware('permission:sessions.view');

    });

});
// Subscription Management APIs

Route::middleware('auth:sanctum')
    ->prefix('subscriptions')
    ->group(function () {

        Route::get('/', [
            SubscriptionController::class, 'index'
        ])->middleware('permission:subscriptions.view');

        Route::get('/lifecycle', [
            SubscriptionLifecycleController::class, 'index'
        ])->middleware('permission:subscriptions.manage');

        Route::post('/{subscription}/lifecycle', [
            SubscriptionLifecycleController::class, 'execute'
        ])->whereNumber('subscription')
            ->middleware([
                'permission:subscriptions.manage',
                'throttle:30,1',
            ]);

        Route::get('/{subscription}', [
            SubscriptionController::class, 'show'
        ])->middleware('permission:subscriptions.view');

        Route::post('/', [
            SubscriptionController::class, 'store'
        ])->middleware('permission:subscriptions.manage');

        Route::patch('/{subscription}', [
            SubscriptionController::class, 'update'
        ])->middleware('permission:subscriptions.manage');

        Route::post('/{subscription}/cancel', [
            SubscriptionController::class, 'cancel'
        ])->middleware('permission:subscriptions.manage');

    });

// Subscription activation eligibility

Route::get(
    '/subscriptions/{subscription}/activation-check',
    SubscriptionActivationController::class
)->whereNumber('subscription')
    ->middleware([
        'auth:sanctum',
        'permission:subscriptions.manage',
    ]);

// Subscriptions eligible for initial invoice generation

Route::get(
    '/invoices/eligible-subscriptions',
    [InvoiceGenerationController::class, 'eligible']
)->middleware([
    'auth:sanctum',
    'permission:invoices.manage',
]);

// Recurring billing overview

Route::get(
'/invoices/billing-overview',
BillingOverviewController::class
)->middleware([
'auth:sanctum',
'permission:invoices.manage',
]);

// Invoice Management APIs

Route::middleware('auth:sanctum')
    ->prefix('invoices')
    ->group(function () {

        Route::get('/', [
            InvoiceController::class, 'index'
        ])->middleware('permission:invoices.view');

        Route::get('/{invoice}', [
            InvoiceController::class, 'show'
        ])->middleware('permission:invoices.view');

    });
Route::post(
    '/invoices/preview',
    InvoicePreviewController::class
)->middleware([
    'auth:sanctum',
    'permission:invoices.manage',
]);
Route::post(
    '/invoices/generate',
    InvoiceGenerationController::class
)->middleware([
    'auth:sanctum',
    'permission:invoices.manage',
]);

// Invoice payment balance

Route::get(
    '/invoices/{invoice}/balance',
    InvoiceBalanceController::class
)->middleware([
    'auth:sanctum',
    'permission:invoices.view',
]);

// Payment Management API

Route::get(
    '/payments',
    [PaymentController::class, 'index']
)->middleware([
    'auth:sanctum',
    'permission:payments.view',
]);

// Payment calculation preview

Route::post(
    '/payments/preview',
    PaymentPreviewController::class
)->middleware([
    'auth:sanctum',
    'permission:payments.record',
]);

// Invoices eligible for payment collection

Route::get(
    '/payments/eligible-invoices',
    EligiblePaymentController::class
)->middleware([
    'auth:sanctum',
    'permission:payments.record',
]);

// Permanent payment recording

Route::post(
    '/payments',
    PaymentRecordingController::class
)->middleware([
    'auth:sanctum',
    'permission:payments.record',
]);

// Printable payment receipts

Route::get(
    '/payments/{payment}/receipt',
    PaymentReceiptController::class
)->whereNumber('payment')
    ->middleware([
        'auth:sanctum',
        'permission:payments.view',
    ]);

// Support ticket management

Route::middleware('auth:sanctum')->group(function () {
    Route::get(
        '/tickets',
        [SupportTicketController::class, 'index']
    )->middleware('permission:tickets.view');

    Route::get(
        '/tickets/options',
        [SupportTicketController::class, 'options']
    )->middleware('permission:tickets.manage');

    Route::get(
        '/tickets/{ticket}',
        [SupportTicketController::class, 'show']
    )->whereNumber('ticket')
        ->middleware('permission:tickets.view');

    Route::post(
        '/tickets',
        [SupportTicketController::class, 'store']
    )->middleware('permission:tickets.manage');

    Route::patch(
        '/tickets/{ticket}',
        [SupportTicketController::class, 'update']
    )->whereNumber('ticket')
        ->middleware('permission:tickets.manage');

    Route::post(
        '/tickets/{ticket}/transition',
        [SupportTicketController::class, 'transition']
    )->whereNumber('ticket')
        ->middleware('permission:tickets.manage');

    Route::post(
        '/tickets/{ticket}/notes',
        [SupportTicketController::class, 'addNote']
    )->whereNumber('ticket')
        ->middleware('permission:tickets.manage');
});
Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/inventory',
        [InventoryController::class, 'index']
    )->middleware('permission:inventory.view');

    Route::get(
        '/inventory/customers',
        [InventoryController::class, 'customers']
    )->middleware('permission:inventory.manage');

    Route::get(
        '/inventory/{asset}',
        [InventoryController::class, 'show']
    )->whereNumber('asset')
        ->middleware('permission:inventory.view');

    Route::post(
        '/inventory',
        [InventoryController::class, 'store']
    )->middleware('permission:inventory.manage');

    Route::post(
        '/inventory/{asset}/transition',
        [InventoryController::class, 'transition']
    )->whereNumber('asset')
        ->middleware('permission:inventory.manage');

});
Route::middleware('auth:sanctum')->group(function () {
    Route::get(
        '/revenueguard/history',
        [RevenueGuardController::class, 'history']
    )->middleware('permission:revenueguard.view');

    Route::get(
        '/revenueguard/history/{scan}',
        [RevenueGuardController::class, 'showScan']
    )->whereNumber('scan')
        ->middleware('permission:revenueguard.view');

    Route::get(
        '/revenueguard/findings',
        [RevenueGuardController::class, 'findings']
    )->middleware('permission:revenueguard.view');

    Route::post(
        '/revenueguard/scan',
        [RevenueGuardController::class, 'scan']
    )->middleware([
        'permission:revenueguard.manage',
        'throttle:6,1',
    ]);

    Route::patch(
        '/revenueguard/findings/{finding}',
        [RevenueGuardController::class, 'updateFinding']
    )->whereNumber('finding')
        ->middleware([
            'permission:revenueguard.manage',
            'throttle:30,1',
        ]);
});