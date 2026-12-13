from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from uaaeos.coordination import discover_skills, save_skill
from uaaeos.core import Problem
from uaaeos.memory import Store


class SkillsTests(unittest.TestCase):
    def test_first_party_skill_discovery_and_pinned_promotion(self):
        library = Path(__file__).resolve().parents[1] / "skills"
        (skill,) = discover_skills(library)
        self.assertEqual(skill["name"], "uaaeos-resume")
        with TemporaryDirectory() as directory, Store(directory, initialize=True) as store:
            candidate = dict(skill, version="1", owner="fixture", source="owned-source", execution_trust="first_party",
                             compatibility="Windows/Python3.13", dependencies=[], permissions=[],
                             maintenance_observed_at="2026-11-16", intended_use="resume a prior job")
            first = save_skill(store, candidate)
            candidate.update(id=first["id"], status="operational")
            with self.assertRaises(Problem):
                save_skill(store, candidate, 1)
            candidate["status"] = "inspected"
            save_skill(store, candidate, 1)
            candidate["status"] = "approved-for-scoped-install"
            with self.assertRaises(Problem):
                save_skill(store, candidate, 2)
            candidate.update(license_review="original project-local text", security_review="no scripts",
                             approval_ref="fixture", installation_scope="project")
            save_skill(store, candidate, 2)
            candidate.update(status="staged", sha256="wrong")
            with self.assertRaises(Problem):
                save_skill(store, candidate, 3)
            self.assertEqual(store.get(None, first["id"])["candidate"]["status"], "approved-for-scoped-install")
