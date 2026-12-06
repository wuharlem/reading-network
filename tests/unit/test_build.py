import json
import os
import re
import shutil
import tempfile
import unittest
from helpers import ROOT, SRC, build, run

JS = os.path.join(SRC, 'js')
# interface words read through a variable, with the expression that reads them; every other word must appear inside a t(...) call
READ_THROUGH_A_VARIABLE = {
    'author': 't(n.type)', 'book': 't(n.type)', 'theme': 't(n.type)', 'motif': 't(n.type)',
    'influence': 't(e.type)', 'cite': 't(e.type)', 'mention': 't(e.type)',
    'sA': 't(x[1]) on the start page', 'sB': 't(x[1]) on the start page', 'sL': 't(x[1]) on the start page',
    'mapLanes': 't(MAPT[kind])', 'mapSun': 't(MAPT[kind])', 'mapLanesSub': 't(MAPT[kind] + "Sub")', 'mapSunSub': 't(MAPT[kind] + "Sub")',
    'localOnly': 'useLocal("localOnly") then t(why)',
    'relWrote': 'rel()', 'relWrittenBy': 'rel()', 'relShaped': 'rel()', 'relShapedBy': 'rel()', 'relCites': 'rel()',
    'relCitedBy': 'rel()', 'relMentions': 'rel()', 'relMentionedIn': 'rel()', 'relTheme': 'rel()', 'relThemeOf': 'rel()',
    'relMotif': 'rel()', 'relMotifOf': 'rel()', 'relSeries': 'rel()',
}
PERSONAL_FILES = {'i18n-personal.js', 'personal.js'}


def source(name):
    with open(os.path.join(JS, name), encoding='utf-8') as f:
        return f.read()


def words(name, lang):
    """The keys of one language's interface words in i18n.js or i18n-personal.js, in the order they are written."""
    text = source(name)
    start = '  %s: {\n' % lang if name == 'i18n.js' else 'Object.assign(T.%s, {\n' % lang
    indent = '    ' if name == 'i18n.js' else '  '
    block = text[text.index(start) + len(start):]
    block = block[:block.index('\n' + indent[2:] + '}')]
    return re.findall(r'^%s([A-Za-z][A-Za-z0-9]*):' % indent, block, re.M)


class BuildTest(unittest.TestCase):
    def test_public_builds_a_complete_page(self):
        p, html = build('public')
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertTrue(html.startswith('<!DOCTYPE html>'))
        self.assertIn('</html>', html)
        self.assertIn('DATA_URL="data.json"', html)
        self.assertIn('PRIVATE=false', html)

    def test_public_has_maps_and_path_finder(self):
        _, html = build('public')
        for needle in ('map-lanes', 'map-sun', 'pathPage', 'd3.min.js'):
            self.assertIn(needle, html)

    def test_public_has_no_personal_layer(self):
        _, html = build('public')
        for needle in ('my-rating', 'reading-network-overlay-v1', 'function bootState', 'function myBook', 'PRIVATE=true'):
            self.assertNotIn(needle, html)

    def test_personal_adds_the_personal_layer(self):
        p, html = build('personal')
        self.assertEqual(p.returncode, 0, p.stderr)
        for needle in ('my-rating', 'function myBook', 'localStorage', 'localOnly', 'PRIVATE=true'):
            self.assertIn(needle, html)

    def test_private_is_an_alias_of_personal(self):
        _, a = build('personal')
        _, b = build('private')
        self.assertEqual(a, b)

    def test_data_url_is_written_into_the_page(self):
        url = 'https://example.org/my/data.json'
        _, html = build('public', url)
        self.assertIn('DATA_URL="%s"' % url, html)
        self.assertNotIn('DATA_URL="data.json"', html)

    def test_data_url_is_escaped(self):
        _, html = build('public', 'https://example.org/a"b.json')
        self.assertIn(r'DATA_URL="https://example.org/a\"b.json"', html)

    def test_page_describes_itself_for_tabs_and_share_previews(self):
        _, html = build('public')
        self.assertIn('<title>閱讀網絡 Reading Network</title>', html)
        for needle in ('<meta name="description"', 'property="og:title"', 'property="og:description"', '<link rel="icon"'):
            self.assertIn(needle, html)
        self.assertNotIn('<title>閱讀網絡 公開版', html)
        self.assertFalse('SITE_META' in html)

    def test_share_preview_address_needs_a_site_url(self):
        _, html = build('public')
        self.assertNotIn('og:url', html)
        self.assertNotIn('og:image', html)
        _, html = build('public', env={'SITE_URL': 'https://someone.github.io/books'})
        self.assertIn('<meta property="og:url" content="https://someone.github.io/books/">', html)
        self.assertIn('<meta property="og:image" content="https://someone.github.io/books/og.png">', html)

    def test_footer_points_to_the_original_repositories_by_default(self):
        _, html = build('public')
        self.assertIn('REPO="https://github.com/wuharlem/reading-network", DATA_REPO="https://github.com/wuharlem/reading-network-data";', html)

    def test_footer_repositories_follow_the_environment(self):
        _, html = build('public', env={'SITE_REPO': 'someone/books', 'DATA_REPO': 'someone/books-data'})
        self.assertIn('REPO="https://github.com/someone/books", DATA_REPO="https://github.com/someone/books-data";', html)
        self.assertNotIn('github.com/wuharlem', html)

    def test_bad_site_settings_fail(self):
        for env in ({'SITE_URL': 'javascript:alert(1)'}, {'SITE_URL': 'https://a.b/"><script>'}, {'SITE_REPO': 'not a repo'}, {'DATA_REPO': 'a/b/c'}):
            p, html = build('public', env=env)
            self.assertNotEqual(p.returncode, 0, env)
            self.assertIsNone(html)

    def test_removed_maps_and_old_search_stay_out(self):
        for mode in ('public', 'personal'):
            _, html = build(mode)
            for needle in ('groupOfBook', 'groupOfAuthor', 'nearBooks', 'mhull', 'map-all', 'drawSearch', 'graph.html'):
                self.assertNotIn(needle, html, mode)

    def test_interface_words_match_in_both_languages(self):
        for name in ('i18n.js', 'i18n-personal.js'):
            zh, en = words(name, 'zh'), words(name, 'en')
            self.assertGreater(len(zh), 10, name)
            self.assertEqual(zh, en, name)
            self.assertEqual(len(zh), len(set(zh)), 'a word is written twice in ' + name)

    def test_every_interface_word_is_used(self):
        files = [f for f in os.listdir(JS) if f.endswith('.js') and not f.startswith('i18n')]  # .DS_Store and the like are not sources
        shared = ''.join(source(f) for f in files if f not in PERSONAL_FILES)
        everything = ''.join(source(f) for f in files)
        # t("key"), or "key" as one of the choices inside a t(...) call
        read = lambda key, code: re.search(r'\bt\([^()]*"%s"[^()]*\)' % key, code)
        for name, code in (('i18n.js', shared), ('i18n-personal.js', everything)):
            unused = [k for k in words(name, 'zh') if not read(k, code) and k not in READ_THROUGH_A_VARIABLE]
            self.assertEqual(unused, [], 'words nothing reads, in ' + name)
        known = set(words('i18n.js', 'zh')) | set(words('i18n-personal.js', 'zh'))
        for key in READ_THROUGH_A_VARIABLE:
            self.assertIn(key, known, 'listed as read through a variable, but there is no such word')
            if key.endswith('Sub'):
                self.assertIn('t(MAPT[kind] + "Sub")', everything, 'nothing reads the map subtitles any more')
            else:
                self.assertIn('"%s"' % key, everything, 'listed as read through a variable, but the code never names it')

    def test_public_page_carries_no_personal_words(self):
        _, html = build('public')
        for needle in ('我的閱讀', 'My reading', 'Claude 推薦', 'saveFail'):
            self.assertNotIn(needle, html)

    def test_every_source_file_is_in_the_page(self):
        _, html = build('personal')
        for f in os.listdir(JS):
            if f.endswith('.js') and f != 'personal-stub.js':
                self.assertIn('/* ===== %s ===== */' % f, html)
        self.assertIn('/* ===== personal-stub.js ===== */', build('public')[1])
        self.assertNotIn('{{', html)

    def copy_of_src(self):
        """A copy of src/ to change freely: build.py reads the files beside itself, so the copy builds from the copy."""
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root)
        shutil.copytree(SRC, os.path.join(root, 'src'))
        # the two files outside src/ that build.py reads: the data format and the version
        os.mkdir(os.path.join(root, 'data'))
        shutil.copy(os.path.join(SRC, '..', 'data', 'format.json'), os.path.join(root, 'data'))
        shutil.copy(os.path.join(SRC, '..', 'package.json'), root)
        return os.path.join(root, 'src')

    def test_a_source_file_nobody_listed_stops_the_build(self):
        for kind in ('css', 'js'):
            src = self.copy_of_src()
            with open(os.path.join(src, kind, 'zz-not-listed.' + kind), 'w') as f:
                f.write('')
            p = run(os.path.join(src, 'build.py'), tempfile.mkdtemp(), 'public')
            self.assertNotEqual(p.returncode, 0, kind)
            self.assertIn('zz-not-listed', p.stderr)

    def test_other_files_in_the_source_folders_are_ignored(self):
        src = self.copy_of_src()
        with open(os.path.join(src, 'js', '.DS_Store'), 'wb') as f:
            f.write(b'\x00\xff')
        p = run(os.path.join(src, 'build.py'), tempfile.mkdtemp(), 'public')
        self.assertEqual(p.returncode, 0, p.stderr)

    def test_a_data_url_cannot_end_or_swallow_the_script(self):
        for url in ('https://example.org/</script>d.json', 'https://example.org/<!--<script>d.json'):
            p, html = build('public', url)
            self.assertEqual(p.returncode, 0, p.stderr)
            script = html[html.rindex('<script>') + 8:html.rindex('</script>')]
            self.assertNotIn('</script', script)
            self.assertNotIn('<!--', script)
            self.assertIn(json.dumps(url).replace('<', '\\u003c'), script)

    def test_page_accepts_the_data_format_of_the_format_file(self):
        with open(os.path.join(SRC, '..', 'data', 'format.json'), encoding='utf-8') as f:
            number = json.load(f)['format']
        self.assertIn('DATA_FORMAT=%d,' % number, build('public')[1])

    def test_page_carries_its_version_and_the_commit_it_was_built_from(self):
        with open(os.path.join(SRC, '..', 'package.json'), encoding='utf-8') as f:
            version = json.load(f)['version']
        _, html = build('public')
        self.assertIn('VERSION="%s", COMMIT="",' % version, html)
        _, html = build('public', env={'BUILD_COMMIT': '82ee9a2eab16200f67e29533ba373dd21450071d'})
        self.assertIn('COMMIT="82ee9a2eab16200f67e29533ba373dd21450071d",', html)
        p, html = build('public', env={'BUILD_COMMIT': '"><script>'})
        self.assertNotEqual(p.returncode, 0)
        self.assertIsNone(html)

    def test_unknown_mode_fails(self):
        p, html = build('everything')
        self.assertNotEqual(p.returncode, 0)
        self.assertIsNone(html)

    def test_build_is_deterministic(self):
        self.assertEqual(build('public')[1], build('public')[1])

    def test_files_the_workflows_and_scripts_name_exist(self):
        """A file moved without its workflow would only fail at the next deploy or release, after the merge."""
        texts = []
        folder = os.path.join(ROOT, '.github', 'workflows')
        for name in sorted(os.listdir(folder)):
            with open(os.path.join(folder, name), encoding='utf-8') as f:
                texts.append(f.read())
        with open(os.path.join(ROOT, 'package.json'), encoding='utf-8') as f:
            texts.append(json.dumps(json.load(f)['scripts']))
        # any word that starts with one of the repository's own folders
        named = set(re.findall(r'(?<![\w./-])((?:src|scripts|tools|data|tests|docs)/[\w./-]*\w)', '\n'.join(texts)))
        for expected in ('src/static/og.png', 'src/build.py', 'scripts/release_notes.py', 'scripts/lint.js',
                         'data/sample/data.json', 'tests/unit'):
            self.assertIn(expected, named)
        for path in sorted(named):
            self.assertTrue(os.path.exists(os.path.join(ROOT, path)), path + ' is named but does not exist')
        # the unit tests are found by folder: an old folder that still exists would run nothing and pass
        targets = set(re.findall(r'discover -s (\S+?)["\s]', '\n'.join(texts)))
        self.assertEqual(targets, {'tests/unit'})
        self.assertTrue(any(f.startswith('test_') for f in os.listdir(os.path.join(ROOT, 'tests', 'unit'))))


if __name__ == '__main__':
    unittest.main()
