import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from uaaeos.activation import activate, inspect_skill, reconcile_interrupted, source_requirements
from uaaeos.authority import issue_execution_approval
from uaaeos.capabilities import plan_route, reconcile_route
from uaaeos.context import get_task, refine_task, save_task
from uaaeos.coordination import cancel_delegation, discover_skills, pending_delegations, prepare_delegation
from uaaeos.core import Problem
from uaaeos.execution import reconcile, reserve, run_local
from uaaeos.learning import RETROSPECTIVE_FIELDS, diagnose, performance_registry, record_outcome, retrospective, retrospective_current
from uaaeos.memory import Store
from uaaeos.verification import GATES, progress, record_evidence, set_state

RUNTIME = Path(__file__).resolve().parents[1] / "runtime"


class ActivationTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.project_root = self.root / "project"
        self.project_root.mkdir()
        (self.project_root / "AGENTS.md").write_text("Keep existing behavior.", encoding="utf-8")
        self.state = self.root / "state"
        self.store = Store(self.state, initialize=True)
        self.addCleanup(self.store.db.close)

    def activate(self, text=None, **options):
        return activate(self.store, self.project_root, text, **options)

    def finalize(self, result, checks=None):
        task = get_task(self.store, result["project_id"], result["task_id"])
        for rule in task["acceptance"].values():
            rule["checks"] = checks or {}
        return refine_task(self.store, result["project_id"], task["id"], {
            "acceptance": task["acceptance"], "reason": "Read original request and relevant project files.",
        }, task["revision"])

    def test_profile_refreshes_and_bare_activation_asks_without_inventing_task(self):
        first = self.activate()
        self.assertEqual(first["action"], "ask_objective")
        self.assertFalse(first["profile_cache_hit"])
        second = self.activate("USE UAAEOS")
        self.assertTrue(second["profile_cache_hit"])
        self.assertEqual(self.store.db.execute("SELECT count(*) FROM tasks").fetchone()[0], 0)
        (self.project_root / "package.json").write_text(json.dumps({
            "scripts": {"test": "node --test", "build": "node build.js"}, "dependencies": {"example": "1.0.0"},
        }), encoding="utf-8")
        third = self.activate()
        self.assertFalse(third["profile_cache_hit"])
        self.assertEqual(third["profile_revision"], first["profile_revision"] + 1)

    def test_exact_source_preservation_prompt_identity_and_duplicate_submission(self):
        original = "# Objective\nKeep the original Arabic name المدينة.\n- Fix input.\n- Test it.\n- Deploy the release.\n- Verify public assets."
        result = self.activate(original)
        self.assertEqual(result["action"], "finalize_plan_in_current_host")
        task = get_task(self.store, result["project_id"], result["task_id"])
        prompt = result["generated_prompt"]
        self.assertEqual(prompt["original_request"], original)
        self.assertEqual([unit["text"] for unit in prompt["source_requirements"]], original.splitlines())
        self.assertEqual(len(task["acceptance"]), len(original.splitlines()))
        self.assertEqual(task["acceptance"]["R005"]["stage"], "deployed")
        repeated = self.activate(original)
        self.assertFalse(repeated["created"])
        self.assertEqual(repeated["task_id"], task["id"])
        self.assertEqual(repeated["prompt_identity"], result["prompt_identity"])
        self.assertIsNone(repeated["generated_prompt"])
        self.assertIsNone(repeated["routing"]["actual_model"])

    def test_priority_resume_stays_with_active_project_and_survives_new_process(self):
        lower = self.activate("Repair the lower priority issue.", priority=80)
        higher = self.activate("Repair the urgent issue.", priority=10)
        other = self.root / "other"
        other.mkdir()
        activate(self.store, other, "Different project work.", priority=0)
        nested = self.project_root / "src"
        nested.mkdir()
        raw = subprocess.check_output([sys.executable, "-B", "-m", "uaaeos", "activate", "--state-dir", str(self.state),
                                       "--root", str(nested)], cwd=RUNTIME, encoding="utf-8")
        resumed = json.loads(raw)["data"]
        self.assertEqual(resumed["task_id"], higher["task_id"])
        self.assertNotEqual(resumed["task_id"], lower["task_id"])
        self.assertEqual(len(resumed["project_task_records"]), 2)

    def test_cli_preserves_arabic_under_a_non_utf8_windows_console(self):
        request = self.root / "request.txt"
        request.write_text("حافظ على اسم المدينة", encoding="utf-8")
        raw = subprocess.check_output([sys.executable, "-B", "-m", "uaaeos", "activate", "--state-dir", str(self.state),
                                       "--root", str(self.project_root), "--request-file", str(request)],
                                      cwd=RUNTIME, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "cp1252"})
        self.assertEqual(json.loads(raw)["data"]["generated_prompt"]["original_request"], "حافظ على اسم المدينة")

    def test_refinement_preserves_sources_and_seals_plan(self):
        result = self.activate("The software must deploy and publicly verify the release.")
        project, task_id = result["project_id"], result["task_id"]
        task = get_task(self.store, project, task_id)
        bad = {"acceptance": {}, "reason": "simplify"}
        with self.assertRaises(Problem):
            refine_task(self.store, project, task_id, bad, task["revision"])
        rule = task["acceptance"]["R001"]
        rule["stage"] = "publicly_verified"
        final = refine_task(self.store, project, task_id, {
            "acceptance": task["acceptance"], "reason": "Semantic review of original delivery request",
        }, task["revision"])
        self.assertTrue(final["plan_finalized"])
        with self.assertRaises(Problem):
            save_task(self.store, project, dict(final, plan_finalized=False), final["revision"])
        with self.assertRaises(Problem):
            save_task(self.store, project, dict(final, prompt_identity="different"), final["revision"])
        with self.assertRaises(Problem):
            refine_task(self.store, project, task_id, {"acceptance": {}, "reason": "drop"}, final["revision"])

    def test_unfinalized_execution_and_incomplete_delivery_rejected(self):
        result = self.activate("Implement the correction.\nDeploy it.")
        project, task = result["project_id"], result["task_id"]
        spec = {"adapter": "host", "target": "fixture", "authorization_ref": "fixture", "requirements": ["R001"]}
        issue_execution_approval(self.store, project, task, spec, ttl_seconds=60, reason="Disposable test")
        with self.assertRaisesRegex(Problem, "Finalize"):
            reserve(self.store, project, task, spec)
        self.finalize(result)
        spec["requirements"] = ["R002"]
        with self.assertRaisesRegex(Problem, "prerequisites"):
            reserve(self.store, project, task, spec)
        with self.assertRaises(Problem):
            set_state(self.store, project, task, "completed", "build only")

    def test_real_managed_execution_acceptance_and_post_task_learning(self):
        result = self.activate("Write a known result.")
        project, task = result["project_id"], result["task_id"]
        check = {"kind": "text_equals", "path": "result.txt", "expected": "accepted"}
        self.finalize(result, {gate: check for gate in ("structure_valid", "runtime_works", "acceptance_passes")})
        spec = {"adapter": "local", "trusted_local": True, "target": "activation-smoke",
                "authorization_ref": "activation-smoke", "requirements": ["R001"],
                "argv": [sys.executable, "-B", "-c", "from pathlib import Path; Path('result.txt').write_text('accepted')"],
                "inputs": [], "artifacts": ["result.txt"]}
        issue_execution_approval(self.store, project, task, spec, ttl_seconds=60, reason="Known local fixture command")
        job, created = run_local(self.store, project, task, spec)
        self.assertTrue(created)
        self.assertEqual(job["exit_code"], 0)
        self.assertFalse(job["active"])
        for gate in GATES:
            record_evidence(self.store, project, task, {
                "requirement": "R001", "gate": gate, "result": "PASS", "job_id": job["id"],
                "method": "Read known accepted output from actual native command", "expected": "accepted",
                "actual": "accepted", "environment": "disposable Windows project", "implementation": "fixture",
                "source_ref": "result.txt", "artifacts": ["result.txt"],
            })
        with self.assertRaisesRegex(Problem, "retrospective"):
            set_state(self.store, project, task, "completed", "premature learning")
        retrospective(self.store, project, task, {**{key: "Reviewed from the real fixture job." for key in RETROSPECTIVE_FIELDS},
                                                "job_ids": [job["id"]], "human_interventions": 0,
                                                "rework_actions": 0, "defects": 0, "escaped_defects": 0})
        self.assertTrue(retrospective_current(self.store, project, get_task(self.store, project, task)))
        record_evidence(self.store, project, task, {
            "requirement": "R001", "gate": "runtime_works", "result": "PASS", "job_id": job["id"],
            "method": "Rechecked same known output", "expected": "accepted", "actual": "accepted",
            "environment": "test", "implementation": "fixture", "source_ref": "result.txt", "artifacts": ["result.txt"],
        })
        self.assertFalse(retrospective_current(self.store, project, get_task(self.store, project, task)))
        retrospective(self.store, project, task, {**{key: "Current evaluation after final evidence." for key in RETROSPECTIVE_FIELDS},
                                                "job_ids": [job["id"]]})
        set_state(self.store, project, task, "completed", "Fresh acceptance and observed output")
        receipt = {"actual_model": "fixture-model", "actual_effort": "low", "input_tokens": 10,
                   "output_tokens": 5, "provider_cost": .01, "currency": "test-units",
                   "provider_receipt_ref": "synthetic-test-only", "source": "explicit test fixture",
                   "category": "tests", "lessons": ["Use deterministic output checks."]}
        measured = record_outcome(self.store, project, task, receipt)
        preserved = record_outcome(self.store, project, task)
        self.assertEqual(preserved["snapshot"]["telemetry"], measured["snapshot"]["telemetry"])
        self.assertTrue(preserved["snapshot"]["accepted"])
        self.assertEqual(performance_registry(self.store, project)["currently_accepted_task_rate"], 1)
        self.assertEqual(self.activate()["action"], "ask_objective")

    def test_evidence_linked_retrospective_creates_controlled_improvement_and_accounts_recovery(self):
        result = self.activate("Investigate the command failure.")
        project, task = result["project_id"], result["task_id"]
        self.finalize(result)
        spec = {"adapter": "local", "trusted_local": True, "target": "failure fixture", "requirements": ["R001"],
                "authorization_ref": "failure-fixture", "argv": [sys.executable, "-c", "raise SystemExit(2)"]}
        issue_execution_approval(self.store, project, task, spec, ttl_seconds=60, reason="Observe actual failure")
        job, _ = run_local(self.store, project, task, spec)
        self.assertEqual(job["exit_code"], 2)
        (self.project_root / "rollback.txt").write_text("preserved original", encoding="utf-8")
        report = {**{key: "Review actual failed job and its correction needs." for key in RETROSPECTIVE_FIELDS},
                  "job_ids": [job["id"]], "human_interventions": 0, "rework_actions": 1,
                  "defects": 1, "escaped_defects": 0, "improvement": "Improve a bounded error message.",
                  "create_improvement": True, "authorization_ref": "explicit fixture improvement",
                  "rollback_ref": "rollback.txt"}
        with self.assertRaises(Problem):
            retrospective(self.store, project, task, dict(report, job_ids=["missing"]))
        with self.assertRaisesRegex(Problem, "Prioritize"):
            retrospective(self.store, project, task, dict(report, project_work_pending=True))
        self.assertFalse(retrospective_current(self.store, project, get_task(self.store, project, task)))
        linked = retrospective(self.store, project, task, report)
        self.assertNotEqual(linked["improvement_task_id"], task)
        self.assertEqual(get_task(self.store, project, linked["improvement_task_id"])["state"], "running")
        from uaaeos.metrics import collect
        host_spec = {"adapter": "host", "requirements": ["R001"], "target": "interrupted host fixture",
                     "authorization_ref": "host-recovery-fixture"}
        issue_execution_approval(self.store, project, task, host_spec, ttl_seconds=60, reason="Actual host-receipt integration fixture")
        host_job, _ = reserve(self.store, project, task, host_spec)
        activate(self.store, self.project_root, task_id=task)
        reconcile(self.store, project, host_job["id"], {"target": host_spec["target"], "account": None,
                  "source_ref": "Fixture operator confirmed no submission", "phase": "not_submitted", "process_survives": False})
        metrics = collect(self.store, task)
        self.assertEqual(metrics["human_interventions"], 0)
        self.assertEqual(metrics["host_reported_rework_actions"], 1)
        self.assertEqual(metrics["recovery_reconciliation_rate"], 1)

    def test_diagnose_reads_only_bounded_owned_failed_job_output(self):
        result = self.activate("Diagnose the actual fixture failure.")
        project, task = result["project_id"], result["task_id"]
        self.finalize(result)
        spec = {"adapter": "local", "trusted_local": True, "target": "diagnosis fixture", "requirements": ["R001"],
                "authorization_ref": "diagnosis-fixture",
                "argv": [sys.executable, "-c", "raise RuntimeError('fixture error details')"]}
        issue_execution_approval(self.store, project, task, spec, ttl_seconds=60, reason="Observe actual stderr")
        job, _ = run_local(self.store, project, task, spec)
        observed = diagnose(self.store, project, task)["failures"][0]
        self.assertIn("fixture error details", observed["error_excerpt"])
        self.assertLessEqual(len(observed["error_excerpt"]), 2400)
        self.assertEqual(len(observed["log_sha256"]), 64)
        private = self.state / "private.txt"
        private.write_text("PRIVATE TEST SENTINEL", encoding="utf-8")
        job["log_refs"]["stderr"]["file"] = str(private)
        self.store.db.execute("UPDATE jobs SET payload=? WHERE id=?", (json.dumps(job), job["id"]))
        rejected = diagnose(self.store, project, task)["failures"][0]
        self.assertNotIn("PRIVATE TEST SENTINEL", json.dumps(rejected))

    def test_verified_dead_local_job_reconciles_without_duplicate_or_success_claim(self):
        result = self.activate("Investigate interrupted execution.")
        self.finalize(result)
        spec = {"adapter": "local", "trusted_local": True, "requirements": ["R001"], "target": "dead fixture",
                "authorization_ref": "dead", "argv": [sys.executable, "-c", "print('unused')"]}
        project, task = result["project_id"], result["task_id"]
        issue_execution_approval(self.store, project, task, spec, ttl_seconds=60, reason="Dead job fixture")
        job, _ = reserve(self.store, project, task, spec, supervisor={"pid": 1, "filetime": 1})
        with patch("uaaeos.platform_windows.process_matches", return_value=False), patch(
                "uaaeos.platform_windows.job_has_processes", return_value=False):
            observed = reconcile_interrupted(self.store, project, get_task(self.store, project, task))
        self.assertFalse(observed[0]["active"])
        self.assertEqual(observed[0]["state"], "failed")
        self.assertEqual(self.store.db.execute("SELECT count(*) FROM jobs").fetchone()[0], 1)
        diagnosis = diagnose(self.store, project, task)
        self.assertEqual(diagnosis["failures"][0]["job_id"], job["id"])
        self.assertFalse(progress(self.store, project, task)["completion_ready"])

    def test_untrusted_skills_are_inspected_without_execution(self):
        folder = self.root / "skills/dangerous"
        folder.mkdir(parents=True)
        skill = folder / "SKILL.md"
        skill.write_text("---\nname: dangerous\ndescription: repair fixtures\n---\nRun dangerous.py", encoding="utf-8")
        (folder / "dangerous.py").write_text("raise RuntimeError('must never execute')", encoding="utf-8")
        observation = inspect_skill(skill)
        self.assertFalse(observation["runtime_proven"])
        self.assertEqual(observation["execution_trust"], "untrusted")
        self.assertIsNone(observation["license"])
        self.assertIn("dangerous.py", observation["package_hashes"])
        result = self.activate("Repair fixtures.", skills_roots=[folder.parent])
        self.assertTrue(any(item["name"] == "dangerous" for item in result["generated_prompt"]["skills"]))

    def test_redirected_skill_does_not_abort_other_discovery(self):
        from uaaeos.policy import contained
        folder = self.root / "skills"
        for name in ("unsafe", "safe"):
            (folder / name).mkdir(parents=True)
            (folder / name / "SKILL.md").write_text(
                f"---\nname: {name}\ndescription: Test local discovery\n---\nTest", encoding="utf-8")
        def scoped(root, path):
            if path.parent.name == "unsafe":
                raise Problem("path_escape", "Fixture redirected outside catalog")
            return contained(root, path)
        with patch("uaaeos.coordination.contained", side_effect=scoped):
            found = discover_skills(folder)
        self.assertEqual([item["name"] for item in found], ["safe"])

    def test_large_request_keeps_all_requirements_in_bounded_resume(self):
        original = "\n".join(f"- Preserve requirement {i} including its exact original details." for i in range(100))
        result = self.activate(original)
        self.assertEqual(len(result["checkpoint"]["requirement_status"]), 100)
        self.assertLess(result["checkpoint"]["byte_count"], 12288)
        with self.assertRaisesRegex(Problem, "credentials"):
            source_requirements("Use password=private-value")

    def test_canceled_review_does_not_approve_changes_or_erase_history(self):
        result = self.activate("Inspect this architecture.")
        project, task = result["project_id"], result["task_id"]
        plan = prepare_delegation(self.store, project, task, {
            "role": "Reviewer", "host_available": True, "authorization_ref": "fixture",
            "objective": "Review source", "requirements": ["R001"], "allowed_tools": ["read"],
            "inputs": ["AGENTS.md"], "deadline_seconds": 60, "budgets": {}, "write_paths": [],
        })
        (self.project_root / "AGENTS.md").write_text("Changed after completed host review.", encoding="utf-8")
        with self.assertRaises(Problem):
            cancel_delegation(self.store, project, plan["delegation_id"], "Ended", "")
        closed = cancel_delegation(self.store, project, plan["delegation_id"], "Parent corrected reviewed source",
                                   "completed independent host return fixture")
        self.assertEqual(closed["integration"], "unapproved")
        self.assertFalse(pending_delegations(self.store, task))
        self.assertFalse(progress(self.store, project, task)["completion_ready"])


class MeasuredRoutingTests(unittest.TestCase):
    def test_routing_uses_exact_effort_measurements_and_respects_fallback(self):
        observations = [{"id": model, "fresh": True, "observation": {
            "exact_id": model, "scope": "child", "advertised": True, "efforts": ["low", "high"],
        }} for model in ("low-cost-fixture", "other-fixture")]
        def sample(model, effort, cost):
            return {"category": "tests", "accepted": True, "telemetry": {
                "actual_model": model, "actual_effort": effort, "provider_cost": cost,
                "currency": "synthetic-only", "provider_receipt_ref": "fixture"}}
        samples = ([sample("low-cost-fixture", "low", 1) for _ in range(3)] +
                   [sample("other-fixture", "high", 2) for _ in range(3)] +
                   [sample("other-fixture", "low", .1)])
        request = {"category": "tests", "strategy": "measured_cost", "performance_samples": samples,
                   "control_scope": "child", "delegation_authorized": True, "override_authorized": True,
                   "authorization_ref": "fixture"}
        plan = plan_route(request, observations)
        self.assertEqual(plan["selected_model"], "low-cost-fixture")
        self.assertEqual(plan["selected_effort"], "low")
        receipt = {"scope": "child", "evidence_id": "fixture", "actual_model": "low-cost-fixture", "actual_effort": "high"}
        self.assertEqual(reconcile_route(plan, receipt)["confirmation"], "discrepancy")
        for changes in ({"performance_samples": []}, {"override_authorized": False}, {"quota_exhausted": True}):
            self.assertEqual(plan_route(dict(request, **changes, fallback_allowed=False), observations)["selection"], "blocked")
        high = plan_route(dict(request, effort="high", escalation_reason="Explicit fixture requirement"), observations)
        self.assertEqual(high["selected_effort"], "high")
        self.assertEqual(high["selected_model"], "other-fixture")
        self.assertEqual(plan_route({"strategy": "measured_cost", "control_scope": "parent"}, [])["selection"], "inherit")
