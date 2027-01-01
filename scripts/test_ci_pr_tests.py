"""Tests for the pull request test selection in .github/workflows/ci.yml (A24-015, N659). Run by pnpm docs:check."""
import pathlib, re, subprocess, textwrap, unittest

CI = pathlib.Path(__file__).resolve().parent.parent / ".github" / "workflows" / "ci.yml"


def block_of(name):
    m = re.search(r"\n( *)# BEGIN " + name + r"\n(.*?)\n *# END " + name, CI.read_text(), re.S)
    assert m, f"{name} markers not found in ci.yml"
    return textwrap.dedent(m.group(1) + "# BEGIN\n" + m.group(2))


class PullRequestTestsTest(unittest.TestCase):
    def test_the_scope_script_chooses_and_anything_unknown_runs_all(self):
        text = CI.read_text()
        self.assertIn("run: node scripts/ci-test-scope.mjs | tee -a \"$GITHUB_OUTPUT\"", text)
        self.assertIn("steps.tests.outputs.scope != 'none' && steps.tests.outputs.scope != 'changed' }}\n        run: pnpm test\n", text)
        self.assertIn('vitest related "${changed[@]}" $scans --run --passWithNoTests', text)
        self.assertIn('git diff --name-only --no-renames --diff-filter=d -z "$BASE" HEAD', text)
        self.assertRegex(text, r"run: pnpm test\n")
        self.assertNotIn("--shard", text)

    def test_source_scan_tests_run_with_the_related_ones(self):
        # A24-015: `related` follows imports only, so the scans are selected by what they read.
        root = CI.parent.parent.parent
        out = subprocess.run(
            ["bash", "-ec", block_of("source-scan selection") + '\nprintf "%s\\n" $scans'],
            cwd=root,
            capture_output=True,
            text=True,
            check=True,
        ).stdout.split()
        for name in ("core-boundary", "dead-code", "network-boundary", "layering"):
            self.assertIn(f"tests/{name}.test.ts", out)


if __name__ == "__main__":
    unittest.main()
