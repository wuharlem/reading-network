import json, os, re, sys, unittest
from helpers import ROOT, run

sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from release_notes import notes  # noqa: E402

TOOL = os.path.join(ROOT, 'scripts', 'release_notes.py')


def read(name):
    with open(os.path.join(ROOT, name), encoding='utf-8') as f:
        return f.read()


class ReleaseTest(unittest.TestCase):
    def test_version_is_a_plain_semantic_version(self):
        self.assertRegex(json.loads(read('package.json'))['version'], r'^\d+\.\d+\.\d+$')

    def test_lock_file_carries_the_same_version(self):
        lock = json.loads(read('package-lock.json'))
        version = json.loads(read('package.json'))['version']
        self.assertEqual(lock['version'], version)
        self.assertEqual(lock['packages']['']['version'], version)

    def test_the_current_version_has_notes_in_the_changelog(self):
        version = json.loads(read('package.json'))['version']
        self.assertTrue(notes(read('CHANGELOG.md'), version), 'CHANGELOG.md has no "## v%s" section' % version)
        p = run(TOOL, version)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertTrue(p.stdout.strip())

    def test_the_newest_changelog_section_is_the_current_version(self):
        first = re.search(r'^## v(\S+)', read('CHANGELOG.md'), re.M).group(1)
        self.assertEqual(first, json.loads(read('package.json'))['version'])

    def test_notes_stop_at_the_next_version(self):
        text = '# Log\n\n## v1.1.0 (today)\n\n- new\n\n## v1.0.0\n\n- old\n'
        self.assertEqual(notes(text, '1.1.0'), '- new')
        self.assertEqual(notes(text, '1.0.0'), '- old')
        self.assertIsNone(notes(text, '1.0'))

    def test_a_longer_version_is_not_taken_for_this_one(self):
        text = '# Log\n\n## v1.2.0-beta\n\n- trial\n\n## v1.2.0+1\n\n- build\n'
        self.assertIsNone(notes(text, '1.2.0'))
        self.assertEqual(notes(text + '\n## v1.2.0\n\n- real\n', '1.2.0'), '- real')
        self.assertIsNone(notes(text, '2.0.0'))

    def test_a_version_without_notes_fails(self):
        self.assertNotEqual(run(TOOL, '99.0.0').returncode, 0)

    def test_tool_reports_the_version(self):
        self.assertEqual(run(TOOL, '--version').stdout.strip(), json.loads(read('package.json'))['version'])


if __name__ == '__main__':
    unittest.main()
