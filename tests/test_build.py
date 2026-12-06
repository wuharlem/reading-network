import os
import re
import unittest
from helpers import SRC, build

JS = os.path.join(SRC, 'js')
# interface words whose key is put together in the code (t(MAPT[kind] + "Sub")), so the key never appears whole
BUILT_KEYS = {'mapLanesSub', 'mapSunSub'}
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
        files = [f for f in os.listdir(JS) if not f.startswith('i18n')]
        shared = ''.join(source(f) for f in files if f not in PERSONAL_FILES)
        everything = ''.join(source(f) for f in files)
        for name, code in (('i18n.js', shared), ('i18n-personal.js', everything)):
            unused = [k for k in words(name, 'zh') if '"%s"' % k not in code and k not in BUILT_KEYS]
            self.assertEqual(unused, [], 'words nothing reads, in ' + name)

    def test_public_page_carries_no_personal_words(self):
        _, html = build('public')
        for needle in ('我的閱讀', 'My reading', 'Claude 推薦', 'saveFail'):
            self.assertNotIn(needle, html)

    def test_every_source_file_is_in_the_page(self):
        _, html = build('personal')
        for f in os.listdir(JS):
            if f != 'public.js':
                self.assertIn('/* ===== %s ===== */' % f, html)
        self.assertIn('/* ===== public.js ===== */', build('public')[1])
        self.assertNotIn('{{', html)

    def test_unknown_mode_fails(self):
        p, html = build('everything')
        self.assertNotEqual(p.returncode, 0)
        self.assertIsNone(html)

    def test_build_is_deterministic(self):
        self.assertEqual(build('public')[1], build('public')[1])


if __name__ == '__main__':
    unittest.main()
