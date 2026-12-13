import unittest
from uaaeos.capabilities import plan_route, reconcile_route


class RoutingTests(unittest.TestCase):
    def test_overrides_fallback_and_actual_receipt(self):
        record = {"id": "obs", "fresh": True, "observation": {
            "exact_id": "fixture-model", "efforts": ["low", "high"], "advertised": True, "scope": "child",
        }}
        request = dict(model="fixture-model", effort="low", control_scope="child",
                       authorization_ref="fixture", delegation_authorized=True, override_authorized=True)
        self.assertEqual(plan_route({"deterministic": True}, [])["selection"], "script")
        self.assertEqual(plan_route(dict(request, control_scope="parent"), [record])["selection"], "inherit")
        self.assertEqual(plan_route(dict(request, override_authorized=False), [record])["selection"], "inherit")
        self.assertEqual(plan_route(dict(request, model="unknown", fallback_allowed=False), [record])["selection"], "blocked")
        self.assertEqual(plan_route(dict(request, effort="Light"), [record])["selection"], "inherit")
        self.assertEqual(plan_route(dict(request, quota_exhausted=True), [record])["selection"], "inherit")
        plan = plan_route(request, [record])
        self.assertEqual(plan["selection"], "propose_child_override")
        self.assertIsNone(plan["actual_model"])
        self.assertIsNone(plan["price"])
        self.assertEqual(reconcile_route(plan, {})["confirmation"], "unconfirmed")
        receipt = dict(scope="child", evidence_id="stub", actual_model="fixture-model", actual_effort="high")
        self.assertEqual(reconcile_route(plan, receipt)["confirmation"], "discrepancy")
