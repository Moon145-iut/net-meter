import os
import secrets

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation

from fastapi import APIRouter, Header, HTTPException


router = APIRouter(
    prefix="/revenueguard",
    tags=["RevenueGuard"],
)


def money(value):
    amount = Decimal(str(value))

    if not amount.is_finite() or amount < 0:
        raise ValueError("Invalid monetary amount")

    return amount


def parse_date(value):
    if not value:
        return None

    return date.fromisoformat(str(value)[:10])


def scan(snapshot):
    today = parse_date(snapshot["as_of"])

    subscriptions = snapshot["subscriptions"]
    invoices = snapshot["invoices"]
    payments = snapshot["payments"]
    radius_checks = snapshot["radius_checks"]
    radius_groups = snapshot["radius_groups"]
    radius_replies = snapshot["radius_replies"]
    assets = snapshot["inventory_assets"]

    findings = []

    invoices_by_subscription = defaultdict(list)
    payments_by_invoice = defaultdict(list)
    groups_by_username = defaultdict(list)

    checks_by_username = {
        row["username"]: row
        for row in radius_checks
    }

    replies_by_username = {
        row["username"]: int(row["total"])
        for row in radius_replies
    }

    subscriptions_by_username = {
        row["radius_username"]: row
        for row in subscriptions
        if row.get("radius_username")
    }

    overdue_totals = defaultdict(lambda: Decimal("0.00"))

    for invoice in invoices:
        invoices_by_subscription[
            invoice["subscription_id"]
        ].append(invoice)

    for payment in payments:
        payments_by_invoice[
            payment["invoice_id"]
        ].append(payment)

    for group in radius_groups:
        groups_by_username[
            group["username"]
        ].append(group["groupname"])

    def add(
        code,
        severity,
        title,
        entity_type,
        entity_id,
        evidence,
        recommendation,
        amount=None,
        currency=None,
    ):
        findings.append({
            "code": code,
            "severity": severity,
            "title": title,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "evidence": evidence,
            "recommendation": recommendation,
            "amount": (
                format(amount, ".2f")
                if amount is not None
                else None
            ),
            "currency": currency,
        })

    # ---------------------------------------
    # SUBSCRIPTION AND RADIUS RECONCILIATION
    # ---------------------------------------

    for sub in subscriptions:
        sid = sub["id"]
        username = sub.get("radius_username") or ""
        status = sub["status"]

        check = checks_by_username.get(username, {})

        credentials = int(check.get("credential_count", 0))
        rejects = int(check.get("reject_count", 0))
        total_checks = int(check.get("total_checks", 0))

        groups = groups_by_username.get(username, [])
        replies = replies_by_username.get(username, 0)

        issued = [
            inv for inv in invoices_by_subscription[sid]
            if inv["status"] == "issued"
        ]

        current_invoices = [
            inv for inv in issued
            if (
                parse_date(inv["billing_period_start"])
                <= today
                <= parse_date(inv["billing_period_end"])
            )
        ]

        # RG-001: Missing or overlapping current invoices.

        if status == "active" and len(current_invoices) != 1:
            add(
                "RG-001",
                "critical",
                "Invalid current invoice coverage",
                "Subscription",
                sid,
                f"Current issued invoices: {len(current_invoices)}",
                "Review billing periods and generate or reconcile the required invoice.",
            )

        # RG-002: Active service has invalid credentials.

        if status == "active" and (
            credentials != 1
            or rejects != 0
            or sub["provisioning_status"] != "provisioned"
        ):
            add(
                "RG-002",
                "critical",
                "Active subscription provisioning mismatch",
                "Subscription",
                sid,
                (
                    f"Credential records: {credentials}; "
                    f"reject rules: {rejects}; "
                    f"provisioning: {sub['provisioning_status']}"
                ),
                "Inspect ERP and RADIUS provisioning history.",
            )

        # RG-003: Cancelled service retains credentials.

        if status == "cancelled" and credentials > 0:
            add(
                "RG-003",
                "critical" if rejects == 0 else "high",
                "Cancelled subscription retains credentials",
                "Subscription",
                sid,
                f"Credentials: {credentials}; reject rules: {rejects}",
                "Verify deprovisioning and account ownership.",
            )

        # RG-004: Suspended service lacks a reject rule.

        if status == "suspended" and rejects != 1:
            add(
                "RG-004",
                "critical",
                "Suspension enforcement mismatch",
                "Subscription",
                sid,
                f"Expected one reject rule; found {rejects}.",
                "Review the RADIUS suspension configuration.",
            )

        # RG-008: Incorrect group membership.

        if status in ("active", "suspended") and (
            groups != [sub.get("radius_group")]
        ):
            add(
                "RG-008",
                "high",
                "Incorrect RADIUS group membership",
                "Subscription",
                sid,
                (
                    f"Expected: {sub.get('radius_group')}; "
                    f"actual: {', '.join(groups) or 'none'}"
                ),
                "Reconcile group membership with the internet plan.",
            )

        # RG-009: Billing schedule mismatch.

        if status == "active" and issued:
            latest_end = max(
                parse_date(inv["billing_period_end"])
                for inv in issued
            )

            expected = latest_end + timedelta(days=1)

            actual = parse_date(
                sub.get("next_billing_date")
            )

            if actual != expected:
                add(
                    "RG-009",
                    "medium",
                    "Next billing date mismatch",
                    "Subscription",
                    sid,
                    f"Expected: {expected}; actual: {actual}",
                    "Reconcile the billing schedule with invoice history.",
                )

        # RG-010: Active subscription beyond its end date.

        end_date = parse_date(sub.get("end_date"))

        if (
            status == "active"
            and end_date
            and end_date < today
        ):
            add(
                "RG-010",
                "high",
                "Active subscription past its end date",
                "Subscription",
                sid,
                f"Agreed end date: {end_date}",
                "Review renewal, expiry or cancellation requirements.",
            )

        # RG-012: Pending account has existing RADIUS records.

        if status == "pending" and (
            total_checks > 0 or groups or replies > 0
        ):
            add(
                "RG-012",
                "high",
                "Pending subscription has RADIUS records",
                "Subscription",
                sid,
                (
                    f"Check records: {total_checks}; "
                    f"group memberships: {len(groups)}; "
                    f"reply records: {replies}"
                ),
                "Verify existing account ownership before provisioning.",
            )

        # RG-013: Expired subscription retains credentials.

        if status == "expired" and credentials > 0 and rejects == 0:
            add(
                "RG-013",
                "critical",
                "Expired subscription may retain network access",
                "Subscription",
                sid,
                "Credential records exist without an explicit reject rule.",
                "Review expiry enforcement and actual authentication state.",
            )

    # RG-005: Credentials without an ERP subscription.

    for username, check in checks_by_username.items():
        if (
            int(check.get("credential_count", 0)) > 0
            and username not in subscriptions_by_username
        ):
            add(
                "RG-005",
                "high",
                "RADIUS account without matching subscription",
                "RadiusAccount",
                username,
                "Credential records exist without an ERP subscription.",
                "Review whether this is an authorized manual or legacy account.",
            )

    # ---------------------------------------
    # FINANCIAL RECONCILIATION
    # ---------------------------------------

    for inv in invoices:
        if inv["status"] != "issued":
            continue

        invoice_id = inv["id"]
        total = money(inv["total_amount"])
        currency = inv["currency"]

        completed = [
            payment
            for payment in payments_by_invoice[invoice_id]
            if payment["status"] == "completed"
        ]

        # RG-011: Payment currency mismatch.

        mismatched = [
            payment["id"]
            for payment in completed
            if payment["currency"] != currency
        ]

        if mismatched:
            add(
                "RG-011",
                "high",
                "Payment currency mismatch",
                "Invoice",
                invoice_id,
                f"Conflicting payment IDs: {mismatched}",
                "Reconcile payment currencies before calculating the balance.",
            )

            # Avoid incorrect financial totals.

            continue

        paid = sum(
            (money(p["amount"]) for p in completed),
            Decimal("0.00"),
        )

        balance = total - paid
        due_date = parse_date(inv.get("due_date"))

        # RG-006: Outstanding overdue invoice.

        if balance > 0 and due_date and due_date < today:
            overdue_totals[currency] += balance

            add(
                "RG-006",
                "high",
                "Overdue invoice balance",
                "Invoice",
                invoice_id,
                f"Payment due date: {due_date}",
                "Review collection status and customer payment history.",
                amount=balance,
                currency=currency,
            )

        # RG-007: Overpayment.

        if balance < 0:
            add(
                "RG-007",
                "high",
                "Invoice overpayment",
                "Invoice",
                invoice_id,
                "Completed payments exceed invoice total.",
                "Review payment reconciliation or customer credit.",
                amount=abs(balance),
                currency=currency,
            )

    # RG-014: Inventory assignment inconsistency.

    for asset in assets:
        assigned = asset["status"] == "assigned"
        has_customer = asset.get("customer_id") is not None

        if assigned != has_customer:
            add(
                "RG-014",
                "medium",
                "Equipment assignment inconsistency",
                "InventoryAsset",
                asset["id"],
                (
                    f"Status: {asset['status']}; "
                    f"customer ID: {asset.get('customer_id')}"
                ),
                "Review equipment movement and assignment history.",
            )

    # ---------------------------------------
    # SUMMARY AND RISK CLASSIFICATION
    # ---------------------------------------

    weights = {
        "critical": 10,
        "high": 5,
        "medium": 2,
        "low": 1,
    }

    findings.sort(
        key=lambda item: (
            -weights[item["severity"]],
            item["code"],
            str(item["entity_id"]),
        )
    )

    counts = Counter(
        item["severity"]
        for item in findings
    )

    by_rule = Counter(
        item["code"]
        for item in findings
    )

    risk_points = sum(
        weights[item["severity"]]
        for item in findings
    )

    return {
        "engine_version": "1.0.0",
        "as_of": today.isoformat(),

        "scanned_at": datetime.now(
            timezone.utc
        ).isoformat(),

        "summary": {
            "total_findings": len(findings),
            "critical": counts["critical"],
            "high": counts["high"],
            "medium": counts["medium"],
            "low": counts["low"],

            "risk_points": risk_points,

            "overdue_by_currency": {
                currency: format(amount, ".2f")
                for currency, amount
                in overdue_totals.items()
            },

            "subscriptions_scanned": len(subscriptions),
            "invoices_scanned": len(invoices),
            "payments_scanned": len(payments),
            "radius_accounts_scanned": len(checks_by_username),
            "assets_scanned": len(assets),
        },

        "findings_by_rule": dict(by_rule),
        "findings": findings,
    }


@router.post("/scan")
def run_scan(
    snapshot: dict,
    x_revenueguard_token: str = Header(default=""),
):
    expected = os.getenv(
        "NETOPS_REVENUEGUARD_TOKEN",
        "",
    )

    if not expected:
        raise HTTPException(
            status_code=503,
            detail="RevenueGuard is not configured.",
        )

    if not secrets.compare_digest(
        x_revenueguard_token.encode("utf-8"),
        expected.encode("utf-8"),
    ):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized service request.",
        )

    try:
        return scan(snapshot)

    except (
        KeyError,
        ValueError,
        TypeError,
        InvalidOperation,
    ):
        raise HTTPException(
            status_code=422,
            detail="Invalid RevenueGuard data snapshot.",
        ) from None