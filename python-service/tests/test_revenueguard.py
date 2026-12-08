import unittest

from app.revenueguard import scan


def empty_snapshot():
    return {
        "as_of": "2026-12-08",
        "subscriptions": [],
        "invoices": [],
        "payments": [],
        "radius_checks": [],
        "radius_groups": [],
        "radius_replies": [],
        "inventory_assets": [],
    }


class RevenueGuardTests(unittest.TestCase):
    def test_empty_database(self):
        result = scan(empty_snapshot())

        self.assertEqual(result["summary"]["total_findings"], 0)
        self.assertEqual(result["findings"], [])

    def test_overdue_invoice_reports_outstanding_balance(self):
        snapshot = empty_snapshot()
        snapshot["invoices"] = [{
            "id": 1,
            "subscription_id": 1,
            "status": "issued",
            "currency": "BDT",
            "total_amount": "1700.00",
            "due_date": "2026-11-30",
        }]
        snapshot["payments"] = [{
            "id": 1,
            "invoice_id": 1,
            "status": "completed",
            "currency": "BDT",
            "amount": "1000.00",
        }]

        result = scan(snapshot)

        self.assertEqual(result["findings_by_rule"]["RG-006"], 1)
        finding = next(
            item for item in result["findings"]
            if item["code"] == "RG-006"
        )
        self.assertEqual(finding["amount"], "700.00")
        self.assertEqual(finding["currency"], "BDT")
        self.assertEqual(
            result["summary"]["overdue_by_currency"]["BDT"],
            "700.00",
        )

    def test_currency_mismatch_and_overpayment_are_reported(self):
        snapshot = empty_snapshot()
        snapshot["invoices"] = [
            {
                "id": 1,
                "subscription_id": 1,
                "status": "issued",
                "currency": "BDT",
                "total_amount": "1700.00",
                "due_date": "2026-11-30",
            },
            {
                "id": 2,
                "subscription_id": 2,
                "status": "issued",
                "currency": "BDT",
                "total_amount": "1000.00",
                "due_date": "2026-11-30",
            },
        ]
        snapshot["payments"] = [
            {
                "id": 1,
                "invoice_id": 1,
                "status": "completed",
                "currency": "USD",
                "amount": "1700.00",
            },
            {
                "id": 2,
                "invoice_id": 2,
                "status": "completed",
                "currency": "BDT",
                "amount": "1100.00",
            },
        ]

        result = scan(snapshot)

        self.assertEqual(result["findings_by_rule"]["RG-011"], 1)
        self.assertEqual(result["findings_by_rule"]["RG-007"], 1)
        self.assertNotIn("RG-006", result["findings_by_rule"])
        overpayment = next(
            item for item in result["findings"]
            if item["code"] == "RG-007"
        )
        self.assertEqual(overpayment["amount"], "100.00")
        self.assertEqual(result["summary"]["overdue_by_currency"], {})

    def test_pending_subscription_with_radius_records_is_flagged(self):
        snapshot = empty_snapshot()
        snapshot["subscriptions"] = [{
            "id": 7,
            "status": "pending",
            "radius_username": "manual-user",
            "radius_group": "fiber",
        }]
        snapshot["radius_checks"] = [{
            "username": "manual-user",
            "credential_count": 1,
            "reject_count": 0,
            "total_checks": 2,
        }]

        result = scan(snapshot)

        self.assertEqual(result["findings_by_rule"]["RG-012"], 1)
        self.assertEqual(result["findings"][0]["entity_id"], 7)

    def test_cancelled_credentials_and_reject_only_record(self):
        snapshot = empty_snapshot()
        snapshot["subscriptions"] = [{
            "id": 8,
            "status": "cancelled",
            "radius_username": "cancelled-user",
        }]
        snapshot["radius_checks"] = [{
            "username": "cancelled-user",
            "credential_count": 1,
            "reject_count": 0,
            "total_checks": 1,
        }, {
            "username": "reject-only-user",
            "credential_count": 0,
            "reject_count": 1,
            "total_checks": 1,
        }]

        result = scan(snapshot)

        self.assertEqual(result["findings_by_rule"]["RG-003"], 1)
        self.assertNotIn("RG-005", result["findings_by_rule"])
        self.assertEqual(result["findings"][0]["entity_id"], 8)

    def test_inventory_assignment_mismatch_is_reported(self):
        snapshot = empty_snapshot()
        snapshot["inventory_assets"] = [
            {
                "id": 1,
                "status": "assigned",
                "customer_id": 5,
            },
            {
                "id": 2,
                "status": "available",
                "customer_id": None,
            },
            {
                "id": 3,
                "status": "assigned",
                "customer_id": None,
            },
        ]

        result = scan(snapshot)

        self.assertEqual(result["findings_by_rule"]["RG-014"], 1)
        self.assertEqual(result["findings"][0]["entity_id"], 3)


if __name__ == "__main__":
    unittest.main()