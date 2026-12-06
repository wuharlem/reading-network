import json, os, re, subprocess, sys, tempfile, unittest
from helpers import ROOT, run

sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from release_notes import notes, release_commit  # noqa: E402

TOOL = os.path.join(ROOT, 'scripts', 'release_notes.py')


def read(name):
    with open(os.path.join(ROOT, name), encoding='utf-8') as f:
        return f.read()


class History:
    """A throwaway git repository to try release_commit() on."""

    def __init__(self, folder):
        self.root = folder
        self.git('init', '-q', '-b', 'main')

    def git(self, *args):
        env = dict(os.environ, GIT_AUTHOR_NAME='t', GIT_AUTHOR_EMAIL='t@example.org', GIT_COMMITTER_NAME='t',
                   GIT_COMMITTER_EMAIL='t@example.org')
        got = subprocess.run(('git', '-C', self.root, '-c', 'commit.gpgsign=false') + args, capture_output=True, text=True, env=env)
        assert got.returncode == 0, got.stderr
        return got.stdout.strip()

    def commit(self, version=None, noted=(), compact=False):
        """One commit; with a version, package.json is rewritten, and CHANGELOG.md gets a section per noted version."""
        if version:
            with open(os.path.join(self.root, 'package.json'), 'w', encoding='utf-8') as f:
                f.write('{"version":"%s"}' % version if compact else json.dumps({'version': version}, indent=2))
        with open(os.path.join(self.root, 'CHANGELOG.md'), 'a', encoding='utf-8') as f:
            f.write(''.join('## v%s\n\n- notes\n\n' % v for v in noted) or '\n')
        self.git('add', '-A')
        self.git('commit', '-q', '-m', 'c')
        return self.git('rev-parse', 'HEAD')


class ReleaseCommitTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.h = History(folder.name)

    def test_the_tag_belongs_on_the_commit_that_brought_the_version(self):
        self.h.commit('1.0.0', noted=['1.0.0'])
        bump = self.h.commit('1.1.0', noted=['1.1.0'])
        self.h.commit()
        self.h.commit()
        self.assertEqual(release_commit(self.h.root), bump)

    def test_however_package_json_is_spaced(self):
        self.h.commit('1.0.0', noted=['1.0.0'])
        bump = self.h.commit('1.1.0', noted=['1.1.0'], compact=True)
        self.h.commit()
        self.assertEqual(release_commit(self.h.root), bump)

    def test_a_bump_whose_notes_came_later_is_tagged_where_the_notes_arrived(self):
        self.h.commit('1.0.0', noted=['1.0.0'])
        self.h.commit('1.1.0')
        fixed = self.h.commit(noted=['1.1.0'])
        self.assertEqual(release_commit(self.h.root), fixed)

    def test_a_version_brought_back_after_a_revert_is_tagged_on_its_second_arrival(self):
        self.h.commit('1.0.0', noted=['1.0.0', '1.1.0'])
        self.h.commit('1.1.0')
        self.h.commit('1.0.0')
        again = self.h.commit('1.1.0')
        self.assertEqual(release_commit(self.h.root), again)

    def test_a_merged_branch_is_tagged_on_the_merge_not_on_the_branch(self):
        self.h.commit('1.0.0', noted=['1.0.0'])
        self.h.git('checkout', '-q', '-b', 'bump')
        self.h.commit('1.1.0', noted=['1.1.0'])
        self.h.git('checkout', '-q', 'main')
        with open(os.path.join(self.h.root, 'other.txt'), 'w') as f:
            f.write('work merged meanwhile')
        self.h.git('add', '-A')
        self.h.git('commit', '-q', '-m', 'other')
        self.h.git('merge', '-q', '--no-ff', '-m', 'merge', 'bump')
        merge = self.h.git('rev-parse', 'HEAD')
        self.h.commit()
        self.assertEqual(release_commit(self.h.root), merge)

    def test_nothing_to_tag_when_the_version_has_no_notes(self):
        self.h.commit('1.0.0')
        self.assertIsNone(release_commit(self.h.root))

    def test_a_clone_without_its_history_is_refused(self):
        self.h.commit('1.0.0', noted=['1.0.0'])
        self.h.commit('1.1.0', noted=['1.1.0'])
        self.h.commit()
        with tempfile.TemporaryDirectory() as shallow:
            got = subprocess.run(['git', 'clone', '-q', '--depth', '1', 'file://' + self.h.root, shallow], capture_output=True, text=True)
            self.assertEqual(got.returncode, 0, got.stderr)
            with self.assertRaises(SystemExit) as stopped:
                release_commit(shallow)
            self.assertIn('whole history', str(stopped.exception))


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
        self.assertIsNone(notes(text, '2.0.0'))

    def test_a_longer_version_is_not_taken_for_this_one(self):
        text = '# Log\n\n## v1.2.0-beta\n\n- trial\n\n## v1.2.0+1\n\n- build\n'
        self.assertIsNone(notes(text, '1.2.0'))
        self.assertEqual(notes(text + '\n## v1.2.0\n\n- real\n', '1.2.0'), '- real')
        self.assertEqual(notes('## v1.2.0: search\n\n- titled\n', '1.2.0'), '- titled')

    def test_a_version_without_notes_fails(self):
        self.assertNotEqual(run(TOOL, '99.0.0').returncode, 0)

    def test_tool_reports_the_version(self):
        self.assertEqual(run(TOOL, '--version').stdout.strip(), json.loads(read('package.json'))['version'])


if __name__ == '__main__':
    unittest.main()
